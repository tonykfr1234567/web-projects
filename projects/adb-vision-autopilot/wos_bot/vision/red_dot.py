"""通用紅點偵測器（純 HSV 雙區間顏色遮罩 ＋ 圓度幾何過濾，完全不存模板）。

對應規格【三、4】：
- 用 HSV 顏色偵測＋圓形判斷找紅點，不存任何紅點圖片模板。
- 透過 RETR_EXTERNAL 外輪廓搭配形態學閉運算，同時支援「純圓形紅點」與「帶白字數字圓章（如 1、2、5、8）」。
- 支援排除禁區（如頂部儲值／商城狀態列、聊天室、或聯盟期間禁止領取的燈塔情報區）與已造訪座標記憶，避免無限循環。
"""

from __future__ import annotations

import math
import time
from dataclasses import dataclass
from typing import Iterable, Optional, Tuple

import cv2
import numpy as np


@dataclass
class RedDotCandidate:
    center: Tuple[int, int]         # 紅點本身中心座標 (x, y)
    tap_xy: Tuple[int, int]         # 建議點擊之所屬按鈕內部座標 (x - offset, y + offset)
    bbox: Tuple[int, int, int, int] # 紅點外框 (x, y, w, h)
    area: float
    circularity: float
    has_counter_badge: bool = False # 內部含高對比白字數字徽章（如 1、8、99+）
    ring_red_ratio: float = 0.0     # 外擴 5px 環帶紅色佔比（真實 UI 紅點 < 0.42，紅底禮包裝飾 >= 0.42）


# 預設全畫面安全排除區（720x1280）：
# 1. 僅排除右上角綠色「＋」鑽石儲值按鈕區塊 (x >= 675, y <= 34)，完整保留左上頭像、統帥（VIP）免費寶箱 (566, 55) 與右上每日免費寶箱 (711, 55)！
# 2. 主城／野外左下聊天文字預覽框 (x < 485, 1085 <= y <= 1166)
DEFAULT_EXCLUSION_ZONES: list[Tuple[int, int, int, int]] = [
    (675, 0, 45, 34),
    (0, 1085, 485, 82),
]

# 主城排除區：
# 1. 主城中央 3D 大熔爐岩漿亮點區 (140, 220, 385, 760)，避免將熔爐火焰誤判為 UI 紅點（所有主城真實紅點均位於四周介面邊欄）
# 2. 頂部資源欄煤炭／資源滿倉提示紅點 (355, 0, 55, 32)，非可領獎項目，避免重複無效點擊
# 3. 右中浮動「雙劍旗幟聯盟戰爭倒數 (687, 514)」高風險戰爭入口 (635, 470, 85, 115)，嚴禁自動點擊！
# （注意：底部「商店」(418, 1235) 已開放巡檢游蕩商人普通資源＋免費刷新與神秘商店免費刷新，不再排除！）
MAIN_CITY_PACK_ZONES: list[Tuple[int, int, int, int]] = [
    (140, 220, 385, 760),
    (355, 0, 55, 32),
    (635, 470, 85, 115),
]

# R1 實測勝出方案（100% 召回率與精準度、峰值延遲降低 59%）：主城僅掃描四條有效 UI 邊欄，完全跳過中央 52% 無效 3D 畫面
MAIN_CITY_UI_STRIPS: list[Tuple[int, int, int, int]] = [
    (0, 0, 720, 100),       # 頂部頭像、統帥 VIP、每日免費寶箱帶
    (0, 100, 140, 1055),    # 左側快捷佇列箭頭與左下任務卷軸帶
    (515, 100, 205, 1055),  # 右側常規／超值活動、寵物、信件帶
    (0, 1155, 720, 125),    # 底部探險／英雄／背包／聯盟導覽列
]


class HsvRedDotDetector:
    """不依賴任何模板小圖的毫秒級雙階段 HSV 紅點與寬型數字紅章偵測器。"""

    def __init__(
        self,
        min_area: float = 62.0,
        max_area: float = 1350.0,
        min_circularity: float = 0.70,
        min_aspect: float = 0.70,
        max_aspect: float = 1.85,
        tap_offset: Tuple[int, int] = (-16, 16),
        exclusion_zones: Optional[list[Tuple[int, int, int, int]]] = None,
        enable_ring_filter: bool = True,
        max_ring_red_ratio: float = 0.42,
    ) -> None:
        self.min_area = float(min_area)
        self.max_area = float(max_area)
        self.min_circularity = float(min_circularity)
        self.min_aspect = float(min_aspect)
        self.max_aspect = float(max_aspect)
        self.tap_offset = tap_offset
        self.exclusion_zones = list(exclusion_zones) if exclusion_zones is not None else list(DEFAULT_EXCLUSION_ZONES)
        self.enable_ring_filter = bool(enable_ring_filter)
        self.max_ring_red_ratio = float(max_ring_red_ratio)
        self._kernel_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
        self._kernel_open = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
        # v6.34 Benchmark AA1a：對 BGR 直接用 COLOR_RGB2HSV（紅 H=0/180 精確映射至 H'=120，S/V 恆等），
        # 單趟 cv2.inRange 免第二次 inRange 與 bitwise_or，主城快 1.10x、子頁快 1.18x、省 1/3 工作緩衝區且 0 差異！
        self._red_rgb_lo = np.array([110, 125, 155], dtype=np.uint8)
        self._red_rgb_hi = np.array([132, 255, 255], dtype=np.uint8)
        self._ring_rgb_lo = np.array([106, 75, 80], dtype=np.uint8)
        self._ring_rgb_hi = np.array([135, 255, 255], dtype=np.uint8)
        # v6.35 Benchmark AB3：白字數字徽章預配置常數（cv2.inRange+countNonZero 快 2.72x、0/216 差異）
        self._white_lo = np.array([0, 0, 210], dtype=np.uint8)
        self._white_hi = np.array([180, 55, 255], dtype=np.uint8)
        # v6.50 Benchmark AQ1a：內層外環紅底與白字徽章預配置緩衝區（全函式再提速 1.20x、0/16 差異）
        self._ring_buf = np.empty((96, 128), dtype=np.uint8)
        self._white_buf = np.empty((64, 96), dtype=np.uint8)

    @staticmethod
    def _compute_active_bbox(
        fw: int,
        fh: int,
        zones: Iterable[Tuple[int, int, int, int]],
        pad: int = 12,
    ) -> Optional[Tuple[int, int, int, int]]:
        """v6.17 實測勝出 (Benchmark J1)：以 1/8 縮尺佔位圖 (<0.02ms) 求出非排除區最小外接框，
        在 BGR->HSV 與形態學前即先裁切有效區（子頁提速 2.63x~8.72x、360 次實圖對照 0 筆差異！）。
        """
        sw = (fw + 7) // 8
        sh = (fh + 7) // 8
        occ = np.ones((sh, sw), dtype=np.uint8)
        for zx, zy, zw, zh in zones:
            # 內縮 1 格粗網格確保絕不誤刪邊界有效像素
            x0 = max(0, (int(zx) + 7) // 8)
            y0 = max(0, (int(zy) + 7) // 8)
            x1 = min(sw, int(zx + zw) // 8)
            y1 = min(sh, int(zy + zh) // 8)
            if x1 > x0 and y1 > y0:
                occ[y0:y1, x0:x1] = 0
        # v6.45 Benchmark AL3a：單次 C++ cv2.boundingRect(occ) 取代 np.nonzero + 4 次 min/max（2,785.75->404.94ms 快 6.88x、0 差異）
        bx, by, bw, bh = cv2.boundingRect(occ)
        if bw <= 0 or bh <= 0:
            return None
        ax0 = max(0, bx * 8 - pad)
        ay0 = max(0, by * 8 - pad)
        ax1 = min(fw, (bx + bw) * 8 + pad)
        ay1 = min(fh, (by + bh) * 8 + pad)
        if ax1 <= ax0 or ay1 <= ay0:
            return None
        return (ax0, ay0, ax1 - ax0, ay1 - ay0)

    @staticmethod
    def _in_any_zone(x: int, y: int, zones: Iterable[Tuple[int, int, int, int]]) -> bool:
        for zx, zy, zw, zh in zones:
            if zx <= x <= zx + zw and zy <= y <= zy + zh:
                return True
        return False

    def detect(
        self,
        frame_bgr: np.ndarray,
        extra_exclusions: Optional[Iterable[Tuple[int, int, int, int]]] = None,
        strip_mode: Optional[str] = None,
        enable_ring_filter: Optional[bool] = None,
    ) -> Tuple[list[RedDotCandidate], float]:
        """在 720x1280 BGR 影格中找出所有符合 HSV 鮮紅圓點或寬型數字紅章（如 99+、21）的紅點清單。
        當 strip_mode='main_city' 時啟用 R1 邊欄條帶裁剪法；內建 v6 外環對比濾網踢除紅底禮包裝飾誤報並標記數字徽章。
        """
        t0 = time.perf_counter()
        if frame_bgr is None or frame_bgr.size == 0:
            return [], 0.0

        fh, fw = frame_bgr.shape[:2]
        zones = list(self.exclusion_zones)
        if extra_exclusions:
            zones.extend(extra_exclusions)
        use_ring = self.enable_ring_filter if enable_ring_filter is None else bool(enable_ring_filter)

        if strip_mode == "main_city" and fw == 720 and fh == 1280:
            strips: list[Tuple[int, int, int, int]] = MAIN_CITY_UI_STRIPS
        elif extra_exclusions:
            active_box = self._compute_active_bbox(fw, fh, zones, pad=12)
            if active_box is None:
                return [], (time.perf_counter() - t0) * 1000.0
            strips = [active_box]
        else:
            strips = [(0, 0, fw, fh)]
        found: list[RedDotCandidate] = []
        # v6.27 T1 + v6.34 AA1a + v6.45 AL1a：預配置 4 緩衝區 (hsv, raw_red, dil, cls) 顯式 dilate+erode 免 MORPH_CLOSE 內部配置（快 1.35x、0 差異）
        buf_cache: dict[Tuple[int, int], Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]] = getattr(self, "_work_buf_cache", None)
        if buf_cache is None:
            buf_cache = {}
            self._work_buf_cache = buf_cache

        for sx, sy, sw, sh in strips:
            sub = frame_bgr[sy : sy + sh, sx : sx + sw]
            if sub.size == 0:
                continue
            b_key = (sh, sw)
            work = buf_cache.get(b_key)
            if work is None:
                if len(buf_cache) >= 8:
                    buf_cache.clear()
                work = (
                    np.empty((sh, sw, 3), dtype=np.uint8),
                    np.empty((sh, sw), dtype=np.uint8),
                )
                buf_cache[b_key] = work
            hsv, raw_red_mask = work
            # v6.34 AA1a：BGR 餵入 COLOR_RGB2HSV，將紅色邊界環繞 [0..10]∪[168..180] 無損映為連續單區間 [110..132]
            cv2.cvtColor(sub, cv2.COLOR_RGB2HSV, dst=hsv)
            cv2.inRange(hsv, self._red_rgb_lo, self._red_rgb_hi, dst=raw_red_mask)

            if cv2.countNonZero(raw_red_mask) < 40:
                continue

            rx, ry, rw_b, rh_b = cv2.boundingRect(raw_red_mask)
            cx0 = max(0, rx - 8)
            cy0 = max(0, ry - 8)
            cx1 = min(sw, rx + rw_b + 8)
            cy1 = min(sh, ry + rh_b + 8)
            # v6.66 Benchmark BG2b：單次連續 cv2.morphologyEx(MORPH_CLOSE) 取代跨距 dil_full/cls_full 切片（2,539.83->2,276.72ms 快 1.12x、省 2 塊大緩衝、0/8 差）
            c_view = cv2.morphologyEx(raw_red_mask[cy0:cy1, cx0:cx1], cv2.MORPH_CLOSE, self._kernel_close)
            cnts, _ = cv2.findContours(c_view, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

            for c in cnts:
                bx_c, by_c, bw, bh = cv2.boundingRect(c)
                if bh <= 0 or bw < 9 or bh < 9 or bw > 68 or bh > 36:
                    continue

                # v6.60 Benchmark BA2a：於 contourArea／arcLength 之前先以寬高比＋尺寸前置剪枝（1,000.61->896.04ms 快 1.12x、0 差異）
                aspect = float(bw) / float(bh)
                can_round = bw <= 44 and self.min_aspect <= aspect <= self.max_aspect
                can_wide = bw >= 22 and 13 <= bh <= 34 and 1.45 <= aspect <= 3.60
                if not (can_round or can_wide):
                    continue

                area = float(cv2.contourArea(c))
                if area < self.min_area or area > self.max_area:
                    continue

                peri = float(cv2.arcLength(c, True))
                if peri <= 1e-3:
                    continue

                bx_l = cx0 + bx_c
                by_l = cy0 + by_c

                circularity = (4.0 * math.pi * area) / (peri * peri)

                # 第一階段：標準圓形小紅點或單雙位數紅章
                is_round_dot = can_round and area <= 700.0 and circularity >= self.min_circularity
                # 第二階段：跨白字寬型膠囊數字徽章（例如 99+、21）
                is_wide_badge = (
                    can_wide
                    and 180.0 <= area <= 1350.0
                    and circularity >= 0.48
                    and (area / float(bw * bh)) >= 0.62
                )
                if not (is_round_dot or is_wide_badge):
                    continue

                bx = sx + bx_l
                by = sy + by_l
                cx = bx + bw // 2
                cy = by + bh // 2
                if self._in_any_zone(cx, cy, zones):
                    continue
                if any((cx - e.center[0]) ** 2 + (cy - e.center[1]) ** 2 <= 14 * 14 for e in found):
                    continue

                # v6 外環對比濾網 + v6.60 BA3a + v6.64 Benchmark BE1b：直接連續 cv2.inRange 取代固定 128x128 跨距切片（1,762.99->1,381.49ms 快 1.28x、0/46 差異）
                ring_red_ratio = 0.0
                if use_ring:
                    rx0, ry0 = max(0, bx_l - 5), max(0, by_l - 5)
                    rx1, ry1 = min(sw, bx_l + bw + 5), min(sh, by_l + bh + 5)
                    rh_r, rw_r = ry1 - ry0, rx1 - rx0
                    ring_hsv = hsv[ry0:ry1, rx0:rx1]
                    broad_red = cv2.inRange(ring_hsv, self._ring_rgb_lo, self._ring_rgb_hi)
                    outer_total = max(1, rh_r * rw_r - bh * bw)
                    broad_cnt = cv2.countNonZero(broad_red)
                    ring_limit = self.max_ring_red_ratio * float(outer_total)
                    if float(broad_cnt) >= ring_limit:
                        iy_rel0, ix_rel0 = by_l - ry0, bx_l - rx0
                        inner_red = broad_red[iy_rel0 : iy_rel0 + bh, ix_rel0 : ix_rel0 + bw]
                        ring_red_px = max(0, broad_cnt - cv2.countNonZero(inner_red))
                        ring_red_ratio = float(ring_red_px) / float(outer_total)
                        if ring_red_ratio >= self.max_ring_red_ratio:
                            continue
                    else:
                        ring_red_ratio = float(broad_cnt) / float(outer_total)

                # 零 OCR 辨識是否為帶白字數字徽章（中心 60% 區域純白像素佔比 8%~55%）
                ix0 = bx_l + max(1, bw // 5)
                iy0 = by_l + max(1, bh // 5)
                ix1 = max(ix0 + 1, bx_l + bw - max(1, bw // 5))
                iy1 = max(iy0 + 1, by_l + bh - max(1, bh // 5))
                inner_hsv = hsv[iy0:iy1, ix0:ix1]
                if inner_hsv.size > 0:
                    ih_i, iw_i = inner_hsv.shape[:2]
                    w_cnt = cv2.countNonZero(cv2.inRange(inner_hsv, self._white_lo, self._white_hi))
                    white_ratio = float(w_cnt) / float(max(1, ih_i * iw_i))
                else:
                    white_ratio = 0.0
                has_counter = 0.08 <= white_ratio <= 0.55

                # v6.6 剔除任務進度紅字「0」（如 0/5、0/10、0/15，寬高約 12x16 瘦長中空圓環，中心為非紅底色而非實心紅點或白字圓章）
                if bw <= 16 and bh <= 18 and aspect < 0.86 and not has_counter:
                    c_cy = by_l + bh // 2
                    c_cx = bx_l + bw // 2
                    core_red = raw_red_mask[max(0, c_cy - 2) : min(sh, c_cy + 2), max(0, c_cx - 2) : min(sw, c_cx + 2)]
                    core_red_ratio = float(cv2.countNonZero(core_red)) / float(max(1, core_red.size))
                    if core_red_ratio < 0.35:
                        continue

                tx = max(16, min(fw - 16, cx + self.tap_offset[0]))
                ty = max(20, min(fh - 16, cy + self.tap_offset[1]))

                found.append(
                    RedDotCandidate(
                        center=(cx, cy),
                        tap_xy=(tx, ty),
                        bbox=(bx, by, bw, bh),
                        area=round(area, 1),
                        circularity=round(circularity, 3),
                        has_counter_badge=has_counter,
                        ring_red_ratio=round(ring_red_ratio, 4),
                    )
                )

        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        return found, elapsed_ms

    @staticmethod
    def pick_nearest(
        candidates: Iterable[RedDotCandidate],
        ref_xy: Tuple[int, int] = (360, 640),
        visited_points: Iterable[Tuple[int, int]] = (),
        visit_radius_px: float = 28.0,
    ) -> Optional[RedDotCandidate]:
        """過濾掉本輪同畫面已點過的紅點座標，並以單趟掃描回傳距離 ref_xy 最近的一顆紅點（v6.50 AQ3b：免排序快 1.09x、0 差異）。"""
        visited = list(visited_points)
        r_sq = visit_radius_px * visit_radius_px
        rx, ry = ref_xy
        best: Optional[RedDotCandidate] = None
        best_d2 = float("inf")

        for cand in candidates:
            cx, cy = cand.center
            if visited and any((cx - vx) ** 2 + (cy - vy) ** 2 <= r_sq for vx, vy in visited):
                continue
            dx = cx - rx
            dy = cy - ry
            d2 = float(dx * dx + dy * dy)
            if d2 < best_d2:
                best_d2 = d2
                best = cand

        return best
