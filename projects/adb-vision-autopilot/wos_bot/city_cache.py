"""主城視覺氣泡秒點偵測器與左側佇列倒數快取（消除重複開關面板、看到圖像立即點擊）。

核心目標：
1. 看到圖像點就對了：在主城（main_city）直接以 OpenCV 偵測倉庫木寶箱、募兵所老兵、軍醫所傷兵、燈塔英雄、紀念碑拼圖書與訓練完成懸浮氣泡，命中立即點擊，不繞遠路開側欄。
2. 零重複任務：只要任一任務展開過一次左側佇列總覽（left_sidebar），立即一次性解析「建築佇列／三座兵營倒數／科技研究倒數／傷兵狀態」並記錄到期時間戳；後續任務直接讀取快取秒判跳過，不再連續開關同一個面板 4～5 次。
3. 紅點徽章預檢：信件匣、每日任務卷軸在主城無紅點徽章時 0 點擊秒跳過。
"""

from __future__ import annotations

import re
import threading
import time
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np

from .vision.matcher import RoiTemplateMatcher
from .vision.ocr_engine import RoiOcrEngine


@dataclass
class BubbleHit:
    kind: str  # 模板名稱或 'white_speech_bubble'
    center: Tuple[int, int]
    score: float
    label: str


_RED_BADGE_LO1 = np.array([0, 145, 155], dtype=np.uint8)
_RED_BADGE_HI1 = np.array([10, 255, 255], dtype=np.uint8)
_RED_BADGE_LO2 = np.array([170, 145, 155], dtype=np.uint8)
_RED_BADGE_HI2 = np.array([180, 255, 255], dtype=np.uint8)
_RED_BADGE_TLS = threading.local()


def has_red_badge(frame: np.ndarray, roi: Tuple[int, int, int, int], min_pixels: int = 18) -> bool:
    """極速檢查按鈕右上角局部 ROI 是否存在紅色通知圓點／數字徽章。

    v6.52 Benchmark AS1c：先驗數學必要條件前篩（對 H∈[0..10]∪[170..180], S>=145, V>=155 恆有 R>=155 且 R-G>=55，
    全 262,144 RGB 色空間 0 漏判）＋TLS dst= 緩衝區免重複配置，160 實圖 ROI 較 v6.20 再提速 1.23x、0/160 差異。
    """
    fh, fw = frame.shape[:2]
    x, y, w, h = roi
    x = max(0, min(fw - 1, x))
    y = max(0, min(fh - 1, y))
    w = max(1, min(fw - x, w))
    h = max(1, min(fh - y, h))
    sub = frame[y : y + h, x : x + w]
    if sub.size == 0:
        return False
    if h <= 160 and w <= 160:
        # v6.63 Benchmark BD1a：形狀精準連續 TLS 緩衝區取代固定 160x160 跨距切片（2,110.27->1,626.18ms 快 1.30x、0/80 差異）
        cache = getattr(_RED_BADGE_TLS, "exact_cache", None)
        if cache is None:
            cache = {}
            _RED_BADGE_TLS.exact_cache = cache
        key = (h, w)
        buf = cache.get(key)
        if buf is None:
            if len(cache) >= 24:
                cache.clear()
            buf = (
                np.empty((h, w, 3), dtype=np.uint8),
                np.empty((h, w), dtype=np.uint8),
                np.empty((h, w), dtype=np.uint8),
            )
            cache[key] = buf
        hsv, r_ch, g_ch = buf
        cv2.extractChannel(sub, 2, dst=r_ch)
        cv2.extractChannel(sub, 1, dst=g_ch)
        cv2.subtract(r_ch, g_ch, dst=g_ch)
        cv2.threshold(g_ch, 54, 255, cv2.THRESH_BINARY, dst=g_ch)
        if cv2.countNonZero(g_ch) < min_pixels:
            return False
        cv2.threshold(r_ch, 154, 255, cv2.THRESH_BINARY, dst=r_ch)
        cv2.bitwise_and(r_ch, g_ch, dst=g_ch)
        if cv2.countNonZero(g_ch) < min_pixels:
            return False
        cv2.cvtColor(sub, cv2.COLOR_BGR2HSV, dst=hsv)
        cv2.inRange(hsv, _RED_BADGE_LO1, _RED_BADGE_HI1, dst=r_ch)
        n1 = cv2.countNonZero(r_ch)
        if n1 >= min_pixels:
            return True
        cv2.inRange(hsv, _RED_BADGE_LO2, _RED_BADGE_HI2, dst=r_ch)
        return (n1 + cv2.countNonZero(r_ch)) >= min_pixels
    hsv = cv2.cvtColor(sub, cv2.COLOR_BGR2HSV)
    n1 = cv2.countNonZero(cv2.inRange(hsv, _RED_BADGE_LO1, _RED_BADGE_HI1))
    if n1 >= min_pixels:
        return True
    n2 = cv2.countNonZero(cv2.inRange(hsv, _RED_BADGE_LO2, _RED_BADGE_HI2))
    return (n1 + n2) >= min_pixels


def parse_countdown_seconds(text: str) -> Optional[int]:
    """解析遊戲內倒數文字（如 '2天 15:30:54'、'20:43:02'、'00:51:01'）為剩餘秒數。"""
    s = text.strip()
    days = 0
    m_day = re.search(r"(\d+)\s*[天dD]", s)
    if m_day:
        days = int(m_day.group(1))
    m_hms = re.search(r"(\d{1,2})\s*:\s*(\d{2})\s*:\s*(\d{2})", s)
    if not m_hms:
        return None
    hh, mm, ss = int(m_hms.group(1)), int(m_hms.group(2)), int(m_hms.group(3))
    return days * 86400 + hh * 3600 + mm * 60 + ss


class CityStateCache:
    """跨任務共享的主城佇列倒數記憶與懸浮氣泡冷卻快取。"""

    _BUBBLE_TEMPLATES: List[Tuple[str, str]] = [
        ("bubble_crystal_lab", "煉晶實驗室火晶提煉氣泡"),
        ("bubble_warehouse_chest", "倉庫木寶箱獎勵氣泡"),
        ("bubble_infirmary_wounded", "軍醫所傷兵治療／收兵氣泡"),
        ("bubble_enlist_office", "募兵所免費忠誠士兵氣泡"),
        ("bubble_lighthouse_hero", "燈塔倖存者／英雄互動氣泡"),
        ("bubble_monument_book", "紀念碑獎勵氣泡"),
    ]
    _SCALES: Tuple[float, ...] = (0.76, 0.88, 1.00, 1.10)

    def __init__(self) -> None:
        self.sidebar_scanned_at: float = 0.0
        self.has_wounded: bool = False
        self.camp_states: Dict[str, str] = {}  # 'infantry'|'lancer'|'marksman' -> 'busy'|'completed'|'idle'
        self.camp_busy_until: Dict[str, float] = {}
        self.research_busy_until: float = 0.0
        self.research_label: str = ""
        self.building_idle_y: Optional[int] = None
        self.upgrade_hold_until: float = 0.0
        self.upgrade_hold_reason: str = ""
        self.free_recruit_ready_at: float = 0.0
        self.explore_chest_retry_at: float = 0.0
        self.tech_donate_ready_at: float = 0.0
        self.gather_ready_at: float = 0.0
        self.arena_done_utc_day: str = ""
        self.vip_claimed_utc_day: str = ""
        self._bubble_cooldowns: Dict[Tuple[int, int], float] = {}
        # v6.19 Benchmark L1b：多尺度氣泡模板預快取（BGR + Gray），避免三層迴圈重複 cv2.resize
        self._scaled_bubble_cache: Dict[Tuple[str, float], Tuple[np.ndarray, np.ndarray]] = {}
        self._bubble_cache_matcher_id: int = 0
        # v6.40 Benchmark AG1a+AG3a：主城 490x860 氣泡偵測預配置工作緩衝區（快 1.17x、0/12 差異）
        self._bubble_hsv_buf: Optional[np.ndarray] = None
        self._bubble_mask_buf: Optional[np.ndarray] = None

    _WHITE_LO = np.array([0, 0, 212], dtype=np.uint8)
    _WHITE_HI = np.array([180, 36, 255], dtype=np.uint8)

    def _get_scaled_bubble_templates(
        self,
        matcher: RoiTemplateMatcher,
        tpl_name: str,
    ) -> List[Tuple[np.ndarray, np.ndarray]]:
        mid = id(matcher)
        if self._bubble_cache_matcher_id != mid:
            self._scaled_bubble_cache.clear()
            self._bubble_cache_matcher_id = mid
        spec = matcher.templates.get(tpl_name)
        if spec is None or spec.image_bgr is None:
            return []
        base_tpl = spec.image_bgr
        th0, tw0 = base_tpl.shape[:2]
        out: List[Tuple[np.ndarray, np.ndarray]] = []
        for sc in self._SCALES:
            key = (tpl_name, sc)
            cached = self._scaled_bubble_cache.get(key)
            if cached is None:
                tw = max(14, int(round(tw0 * sc)))
                th = max(14, int(round(th0 * sc)))
                tpl_bgr = (
                    base_tpl
                    if sc == 1.0
                    else cv2.resize(
                        base_tpl,
                        (tw, th),
                        interpolation=cv2.INTER_AREA if sc < 1.0 else cv2.INTER_CUBIC,
                    )
                )
                tpl_gray = cv2.cvtColor(tpl_bgr, cv2.COLOR_BGR2GRAY)
                cached = (tpl_gray, tpl_bgr)
                self._scaled_bubble_cache[key] = cached
            out.append(cached)
        return out

    def sidebar_is_fresh(self, max_age_sec: float = 90.0) -> bool:
        return (time.time() - self.sidebar_scanned_at) <= max_age_sec

    def all_camps_busy(self) -> Tuple[bool, int]:
        """若三座兵營皆在倒數訓練中且尚未到期，回傳 (True, 最快剩餘秒數)。"""
        now = time.time()
        rem_list: List[int] = []
        for ck in ("infantry", "lancer", "marksman"):
            if self.camp_states.get(ck) != "busy":
                return False, 0
            until = self.camp_busy_until.get(ck, 0.0)
            if until <= now + 5:
                return False, 0
            rem_list.append(int(until - now))
        return True, min(rem_list) if rem_list else 0

    def research_is_busy(self) -> Tuple[bool, int]:
        rem = int(self.research_busy_until - time.time())
        return (rem > 5), max(0, rem)

    def mark_camp_started(self, camp_key: str, default_sec: int = 3600) -> None:
        self.camp_states[camp_key] = "busy"
        self.camp_busy_until[camp_key] = time.time() + default_sec

    def update_from_sidebar(self, frame: np.ndarray, ocr: RoiOcrEngine) -> None:
        """一次性解析 left_sidebar 內所有佇列（建築、三兵營、科技、傷兵），供後續所有任務零點擊共用。"""
        now = time.time()
        # v6.10 實測精修 ROI (12, 290, 318, 595)：排除頂部分頁與右側藍箭頭圖示，提速 -116ms 且完整涵蓋 y=845 科技研究倒數！
        boxes = ocr.detect_boxes_in_roi(frame, (12, 290, 318, 595))
        norm_rows = [(ocr.normalize_zh(b.text), b.text, b.center) for b in boxes]

        # 1) 傷兵狀態
        wounded = False
        for nt, _, _ in norm_rows:
            if ("伤兵" in nt or "军医" in nt or "治疗" in nt) and ("升级" not in nt):
                wounded = True
                break
        self.has_wounded = wounded

        # 2) 建築空閒佇列
        idle_bldg_y: Optional[int] = None
        for nt, _, (_, cy) in norm_rows:
            if cy <= 455 and "空闲" in nt:
                idle_bldg_y = cy
                break
        self.building_idle_y = idle_bldg_y

        # 3) 三座兵營狀態與倒數秒數
        camp_map = {"infantry": "盾兵", "lancer": "矛兵", "marksman": "射手"}
        for ck, zh in camp_map.items():
            n_zh = ocr.normalize_zh(zh)
            label_y: Optional[int] = None
            for nt, _, (_, cy) in norm_rows:
                if 450 <= cy <= 780 and (nt == n_zh or (n_zh in nt and len(nt) <= 4)):
                    label_y = cy
                    break
            if label_y is None:
                continue
            status_nt = ""
            status_raw = ""
            for nt, raw_t, (_, cy) in norm_rows:
                if 10 <= (cy - label_y) <= 52:
                    status_nt = nt
                    status_raw = raw_t
                    break
            if "已完成" in status_nt:
                self.camp_states[ck] = "completed"
                self.camp_busy_until[ck] = 0.0
            elif "空闲" in status_nt:
                self.camp_states[ck] = "idle"
                self.camp_busy_until[ck] = 0.0
            else:
                sec = parse_countdown_seconds(status_raw)
                if sec is not None and sec > 0:
                    self.camp_states[ck] = "busy"
                    self.camp_busy_until[ck] = now + sec

        # 4) 科技研究倒數
        tech_header_y: Optional[int] = None
        for nt, _, (_, cy) in norm_rows:
            if "科技研究" in nt:
                tech_header_y = cy
                break
        if tech_header_y is not None:
            sub_lines: List[str] = []
            for nt, raw_t, (_, cy) in norm_rows:
                if 14 <= (cy - tech_header_y) <= 105:
                    sub_lines.append(raw_t)
            joined = " ".join(sub_lines)
            if "空闲" in ocr.normalize_zh(joined):
                self.research_busy_until = 0.0
                self.research_label = "空闲中"
            else:
                sec = parse_countdown_seconds(joined)
                if sec is not None and sec > 0:
                    self.research_busy_until = now + sec
                    self.research_label = joined

        self.sidebar_scanned_at = now

    def mark_bubble_tapped(self, xy: Tuple[int, int], cooldown_sec: float = 35.0) -> None:
        cell = (xy[0] // 48, xy[1] // 48)
        self._bubble_cooldowns[cell] = time.time() + cooldown_sec

    def _is_bubble_cooled_down(self, xy: Tuple[int, int]) -> bool:
        now = time.time()
        gx, gy = xy[0] // 48, xy[1] // 48
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                if self._bubble_cooldowns.get((gx + dx, gy + dy), 0.0) > now:
                    return True
        return False

    @staticmethod
    def _is_safe_city_bubble_coord(x: int, y: int) -> bool:
        """排除主城四周固定 UI 按鈕區（頂部資源列、左側抽屜鈕、右側禮包活動列、底部導覽與聊天區）。"""
        if y < 140 or y > 975:
            return False
        if x < 38 and 480 <= y <= 595:
            return False
        # 右側雙排禮包活動區（含秘寶獵人／狂歡大促延伸氣泡 x >= 450, y <= 365）與常駐按鈕欄 (x >= 500)
        if x >= 450 and y <= 365:
            return False
        if x >= 500:
            return False
        return True

    def detect_city_bubble(
        self,
        frame: np.ndarray,
        matcher: RoiTemplateMatcher,
        only_template: Optional[str] = None,
    ) -> Optional[BubbleHit]:
        """先以 0.5ms 鎖定主城內純白圓角氣泡候選框，再僅對小區塊執行多尺度模板比對（總耗時 < 3 ms）。"""
        rx, ry, rw, rh = (16, 130, 490, 860)
        sub = frame[ry : ry + rh, rx : rx + rw]
        if sub.size == 0:
            return None

        sh_s, sw_s = sub.shape[:2]
        if self._bubble_hsv_buf is None or self._bubble_hsv_buf.shape[:2] != (sh_s, sw_s):
            self._bubble_hsv_buf = np.empty((sh_s, sw_s, 3), dtype=np.uint8)
            self._bubble_mask_buf = np.empty((sh_s, sw_s), dtype=np.uint8)
        hsv = self._bubble_hsv_buf
        white_mask = self._bubble_mask_buf
        assert white_mask is not None
        cv2.cvtColor(sub, cv2.COLOR_BGR2HSV, dst=hsv)
        cv2.inRange(hsv, self._WHITE_LO, self._WHITE_HI, dst=white_mask)
        cnts, _ = cv2.findContours(white_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        # v6.40 Benchmark AG1a+AG3a：先用 boundingRect 濾掉 98% 雪地雜訊輪廓再算 contourArea 與排序，提速 1.17x 且結果 100% 恆等！
        patches: List[Tuple[int, int, int, int, float, float]] = []
        for c in cnts:
            bx, by, bw, bh = cv2.boundingRect(c)
            if not (36 <= bw <= 96 and 36 <= bh <= 102):
                continue
            aspect = bw / float(bh)
            if not (0.68 <= aspect <= 1.25):
                continue
            area = cv2.contourArea(c)
            if area < 700:
                continue
            cx = rx + bx + bw // 2
            cy = ry + by + bh // 2
            if not self._is_safe_city_bubble_coord(cx, cy):
                continue
            if self._is_bubble_cooled_down((cx, cy)):
                continue
            inner = hsv[by + 8 : by + bh - 10, bx + 8 : bx + bw - 8]
            # v6.60 Benchmark BA1a_contig：extractChannel 轉連續單通道＋原地 THRESH_BINARY 取代非連續 inner[:,:,1] 切片（339.63->258.08ms 快 1.32x、0 差異）
            if inner.size > 0:
                s_ch = cv2.extractChannel(inner, 1)
                cv2.threshold(s_ch, 55, 255, cv2.THRESH_BINARY, dst=s_ch)
                colorful_ratio = cv2.countNonZero(s_ch) / float(inner.shape[0] * inner.shape[1])
            else:
                colorful_ratio = 0.0
            patches.append((bx, by, bw, bh, colorful_ratio, float(area)))
        if len(patches) > 1:
            patches.sort(key=lambda p: p[5], reverse=True)

        if not patches:
            return None

        candidates = (
            [(t, lbl) for t, lbl in self._BUBBLE_TEMPLATES if t == only_template]
            if only_template
            else self._BUBBLE_TEMPLATES
        )

        # v6.19 Benchmark L1b：預快取多尺度灰階粗篩 (>=0.58，實測正樣本最低 0.834 具 +0.254 安全邊際) -> BGR 精驗（提速 2.36x、p95 降 2.69x、零誤差）
        best_hit: Optional[BubbleHit] = None
        for bx, by, bw, bh, _, _ in patches:
            p_x1 = max(0, bx - 14)
            p_y1 = max(0, by - 14)
            p_x2 = min(rw, bx + bw + 14)
            p_y2 = min(rh, by + bh + 14)
            patch_bgr = sub[p_y1:p_y2, p_x1:p_x2]
            patch_gray = cv2.cvtColor(patch_bgr, cv2.COLOR_BGR2GRAY)
            ph, pw = patch_bgr.shape[:2]

            for tpl_name, label in candidates:
                for tpl_gray, tpl_bgr in self._get_scaled_bubble_templates(matcher, tpl_name):
                    th, tw = tpl_gray.shape[:2]
                    if tw >= pw or th >= ph:
                        continue
                    gres = cv2.matchTemplate(patch_gray, tpl_gray, cv2.TM_CCOEFF_NORMED)
                    _, gmax, _, _ = cv2.minMaxLoc(gres)
                    if gmax < 0.58:
                        continue
                    res = cv2.matchTemplate(patch_bgr, tpl_bgr, cv2.TM_CCOEFF_NORMED)
                    _, max_v, _, max_loc = cv2.minMaxLoc(res)
                    if max_v >= 0.76:
                        cx = rx + p_x1 + max_loc[0] + tw // 2
                        cy = ry + p_y1 + max_loc[1] + th // 2
                        if best_hit is None or max_v > best_hit.score:
                            best_hit = BubbleHit(kind=tpl_name, center=(cx, cy), score=float(max_v), label=label)

        if best_hit is not None or only_template is not None:
            return best_hit

        # Pass 2：通用純白圓角氣泡（v6.17 提高門檻 colorful>=0.28 & dark_edge>=0.12，徹底杜絕雪地白屋頂 score=0.18 誤觸！）
        for bx, by, bw, bh, colorful_ratio, p_area in patches:
            if bw >= 50 and bh >= 54 and colorful_ratio >= 0.28 and p_area >= 1350:
                ring_hsv = hsv[max(0, by - 3) : min(rh, by + bh + 3), max(0, bx - 3) : min(rw, bx + bw + 3)]
                # v6.60 Benchmark BA1a_contig：extractChannel(2)＋原地 THRESH_BINARY_INV 精確等價 (ring_v < 95)（快 1.32x、0 差異）
                v_ch = cv2.extractChannel(ring_hsv, 2)
                cv2.threshold(v_ch, 94, 255, cv2.THRESH_BINARY_INV, dst=v_ch)
                dark_edge_ratio = cv2.countNonZero(v_ch) / float(max(1, v_ch.size))
                if dark_edge_ratio >= 0.12:
                    return BubbleHit(
                        kind="white_speech_bubble",
                        center=(rx + bx + bw // 2, ry + by + bh // 2),
                        score=round(colorful_ratio, 3),
                        label="主城建築懸浮圖示氣泡",
                    )

        return None
