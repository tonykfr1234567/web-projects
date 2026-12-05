"""活動與資源妥善利用模組：野外「情報燈塔」自動清任務領獎（world_intel.py）。

功能與零鑽石安全保證：
1. 檢查主城左上領主體力罐頭（`min_stamina`，預設 80）；體力充足才切換至野外世界地圖。
2. 點擊野外右側「情報」圖示 `(668, 862)` 進入 `intel_map_screen`：
   - 優先點擊底部綠色「一鍵領取」按鈕領取已完成情報獎勵。
   - 掃描雪地地圖上金色／紫色／藍色高飽和情報點（營救、野獸、探險），點擊彈出 `intel_pin_popup` -> 點擊藍色「前往查看」`(360, 934)`。
3. 鏡頭定位至目標後，於彈窗僅點擊安全 PvE 動作按鈕（「營救」「探險」「查看」「討伐」「出征」「開始戰鬥」），
   嚴格封鎖所有鑽石、現金、攻擊玩家城池與遷城字樣！
4. 在 `march_deploy_screen` 出征編隊畫面中，先檢查是否出現紅字「勝算較低」：若有則先點一次左下「平均配置」補滿兵力，
   補滿仍不足則安全放棄返回不白送體力；否則點擊右下藍色「出征」。
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import List, Optional, Tuple

import cv2
import numpy as np

from ..config_loader import PROJECT_ROOT
from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation, StepOutcome
from ..vision.fast_features import classify_button_state
from .base import TaskModule

_SAFE_INTEL_ACTIONS = ("营救", "探险", "讨伐", "出征", "前往查看", "查看", "领取", "一键领取", "开始战斗", "挑战")
_FORBID_INTEL_WORDS = ("钻石", "购买", "立即", "侦察", "攻打", "集结", "迁城", "玩家", "¥", "$")
_UNWINNABLE_CACHE_PATH = PROJECT_ROOT / "logs" / "unwinnable_intel_pins.json"


class WorldIntelTask(TaskModule):
    task_key = "world_intel"
    category = "events"
    display_name = "野外情報燈塔自動清理（善用體力領火晶與英雄碎片）"
    max_steps_per_run = 24
    allow_decide_on_unknown = True

    _STAMINA_ROI = (24, 96, 70, 28)
    # v6.18+v6.58 跨輪且跨重啟持久化之高戰損情報點冷卻表（以 28px 格點記錄「平均配置後仍勝算較低」目標，冷卻 30 分鐘）
    _UNWINNABLE_PIN_UNTIL: dict[Tuple[int, int], float] = {}
    _UNWINNABLE_LOADED: bool = False

    @classmethod
    def _ensure_unwinnable_loaded(cls) -> None:
        if cls._UNWINNABLE_LOADED:
            return
        cls._UNWINNABLE_LOADED = True
        try:
            if _UNWINNABLE_CACHE_PATH.exists():
                raw = json.loads(_UNWINNABLE_CACHE_PATH.read_text(encoding="utf-8"))
                now_ts = time.time()
                if isinstance(raw, dict):
                    for k, exp in raw.items():
                        if isinstance(exp, (int, float)) and float(exp) > now_ts:
                            parts = str(k).split(",")
                            if len(parts) == 2:
                                cls._UNWINNABLE_PIN_UNTIL[(int(parts[0]), int(parts[1]))] = float(exp)
        except Exception:
            pass

    @classmethod
    def _save_unwinnable_pins(cls) -> None:
        try:
            now_ts = time.time()
            alive = {
                f"{gx},{gy}": round(exp, 1)
                for (gx, gy), exp in list(cls._UNWINNABLE_PIN_UNTIL.items())
                if exp > now_ts
            }
            _UNWINNABLE_CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
            _UNWINNABLE_CACHE_PATH.write_text(json.dumps(alive, ensure_ascii=False), encoding="utf-8")
        except Exception:
            pass

    def on_start(self, fsm: GameStateMachine) -> None:
        self._ensure_unwinnable_loaded()
        self.min_stamina: int = int(self.task_cfg.get("min_stamina", 80))
        self.max_intel_per_run: int = int(self.task_cfg.get("max_intel_per_run", 3))
        self._stamina_val: Optional[int] = None
        self._entered_intel_once = False
        self._clicked_go_view = False
        self._dispatched_count = 0
        self._claimed_count = 0
        self._visited_pins: List[Tuple[int, int]] = []
        self._last_pin_xy: Optional[Tuple[int, int]] = None
        self._all_exec_tapped = 0
        self._pin_popup_taps = 0
        self._equalized_once = False
        self._finished = False

    def on_step_outcome(self, outcome: StepOutcome) -> None:
        if outcome.screen_after == "intel_map_screen":
            self._entered_intel_once = True
            self._clicked_go_view = False
            self._equalized_once = False

    _PIN_GOLD_LO = np.array([12, 130, 140], dtype=np.uint8)
    _PIN_GOLD_HI = np.array([30, 255, 255], dtype=np.uint8)
    _PIN_PURP_LO = np.array([126, 100, 110], dtype=np.uint8)
    _PIN_PURP_HI = np.array([158, 255, 255], dtype=np.uint8)
    _PIN_BLUE_LO = np.array([98, 130, 130], dtype=np.uint8)
    _PIN_BLUE_HI = np.array([118, 255, 255], dtype=np.uint8)
    # v6.53 Benchmark AT1a：底部綠鈕、體力紅字與勝算紅字常數（TLS dst= ＋ 互斥 countNonZero 免 bitwise_or，快 1.49x、0/9 差異）
    _WI_G_LO = np.array([38, 85, 110], dtype=np.uint8)
    _WI_G_HI = np.array([84, 255, 255], dtype=np.uint8)
    _WI_CR1_LO = np.array([0, 140, 150], dtype=np.uint8)
    _WI_CR1_HI = np.array([8, 255, 255], dtype=np.uint8)
    _WI_CR2_LO = np.array([172, 140, 150], dtype=np.uint8)
    _WI_CR2_HI = np.array([180, 255, 255], dtype=np.uint8)
    _WI_WR1_LO = np.array([0, 110, 130], dtype=np.uint8)
    _WI_WR1_HI = np.array([22, 255, 255], dtype=np.uint8)
    _WI_WR2_LO = np.array([165, 110, 130], dtype=np.uint8)
    _WI_WR2_HI = np.array([180, 255, 255], dtype=np.uint8)

    @classmethod
    def _get_hsv_tls(cls):
        import threading

        tls = getattr(cls, "_pin_tls", None)
        if tls is None:
            tls = threading.local()
            cls._pin_tls = tls
        return tls

    @classmethod
    def _find_intel_pins(cls, frame: np.ndarray) -> List[Tuple[int, int, int]]:
        """在情報雪地地圖 (x=45..675, y=195..1060) 偵測金色(優先0) / 紫色(優先1) / 藍色(優先2)情報水滴標記。"""
        import threading

        crop = frame[195:1060, 45:675]
        ch, cw = crop.shape[:2]
        # v6.27 Benchmark T3：執行緒獨立預配置 dst= 緩衝區 ＋ countNonZero < 900 空層早退（快 1.10x、數學 0/40 差異）
        tls = getattr(cls, "_pin_tls", None)
        if tls is None:
            tls = threading.local()
            cls._pin_tls = tls
        hsv = getattr(tls, "hsv", None)
        mask = getattr(tls, "mask", None)
        if hsv is None or hsv.shape[:2] != (ch, cw):
            hsv = np.empty((ch, cw, 3), dtype=np.uint8)
            mask = np.empty((ch, cw), dtype=np.uint8)
            tls.hsv = hsv
            tls.mask = mask
        cv2.cvtColor(crop, cv2.COLOR_BGR2HSV, dst=hsv)
        pins: List[Tuple[int, int, int]] = []

        # 金橘色 / 紫色 / 藍色情報標記（維持原解析度防漏抓金色水滴，單水滴面積 >= 900 故 < 900 數學必無輪廓）
        for prio, lo, hi in (
            (0, cls._PIN_GOLD_LO, cls._PIN_GOLD_HI),
            (1, cls._PIN_PURP_LO, cls._PIN_PURP_HI),
            (2, cls._PIN_BLUE_LO, cls._PIN_BLUE_HI),
        ):
            cv2.inRange(hsv, lo, hi, dst=mask)
            if cv2.countNonZero(mask) < 900:
                continue
            cnts, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            for c in cnts:
                area = cv2.contourArea(c)
                if 900 <= area <= 12000:
                    x, y, w, h = cv2.boundingRect(c)
                    if 36 <= w <= 135 and 42 <= h <= 165:
                        pins.append((prio, 45 + x + w // 2, 195 + y + h // 2))
        pins.sort(key=lambda t: (t[0], t[2], t[1]))
        return pins

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        scr = obs.screen_id
        frame = obs.snapshot.frame

        if scr == "congrats_dismiss_popup":
            from ..vision.fast_features import fast_gray_mean

            bot_mean = fast_gray_mean(frame[1100:1260, 40:680])
            if bot_mean < 65.0:
                return ActionPlan(kind="tap_xy", target_xy=(360, 1135), reason="關閉情報獎勵展示彈窗", check_blacklist=False)

        if scr == "main_city":
            if self._finished or self._dispatched_count >= self.max_intel_per_run:
                return ActionPlan(
                    kind="done",
                    reason=(
                        f"野外情報燈塔巡檢完成（領獎={self._claimed_count}，派出={self._dispatched_count}，"
                        f"剩餘體力={self._stamina_val}，零鑽石消耗）"
                    ),
                )
            if self._stamina_val is None:
                val, _ = self.fsm.ocr.read_hud_integer(frame, self._STAMINA_ROI)
                if val is None:
                    import re as _re
                    fb_raw = self.fsm.ocr.read_roi_text(frame, self._STAMINA_ROI, single_line=True)
                    m_fb = _re.search(r"\d+", fb_raw.text or "")
                    if m_fb:
                        val = int(m_fb.group(0))
                self._stamina_val = val
                if val is None or val < self.min_stamina:
                    self._finished = True
                    return ActionPlan(
                        kind="done",
                        reason=f"目前體力 {val} 無法辨識或低於下限 {self.min_stamina}，保留體力安全略過本輪情報燈塔",
                    )
            return ActionPlan(
                kind="tap_template",
                template_id="anchor_main_world_btn",
                expected_screen="world_map",
                poll_timeout_sec=4.5,
                reason=f"體力充足 ({self._stamina_val})，點擊右下「野外」前往燈塔情報（v6.26 延長雲霧轉場 4.5s 防半途誤判）",
                check_blacklist=False,
            )

        if scr == "world_map":
            if self._finished or self._dispatched_count >= self.max_intel_per_run:
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_world_to_city",
                    expected_screen="main_city",
                    poll_timeout_sec=3.5,
                    reason="本輪情報燈塔任務已處理完畢，返回主城",
                    check_blacklist=False,
                )

            # 若剛從情報彈窗點擊「前往查看」，搜尋畫面中安全 PvE 動作按鈕（營救／探險／討伐／出征）
            if self._clicked_go_view:
                self._clicked_go_view = False
                for bx, by, bw, bh in self.fsm.ocr.find_colorful_button_boxes(frame, (80, 420, 560, 680)):
                    raw = self.fsm.ocr.read_roi_text(frame, (bx, by, bw, bh), single_line=True).text.strip()
                    nt = self.fsm.ocr.normalize_zh(raw)
                    if any(b in nt for b in _FORBID_INTEL_WORDS):
                        continue
                    if any(ok in nt for ok in _SAFE_INTEL_ACTIONS):
                        self._dispatched_count += 1
                        return ActionPlan(
                            kind="tap_xy",
                            target_xy=(bx + bw // 2, by + bh // 2),
                            verify_roi=(60, 200, 600, 960),
                            blacklist_roi=(bx, by, bw, bh),
                            reason=f"[情報燈塔] 點擊世界地圖情報目標按鈕「{raw}」",
                            check_blacklist=True,
                        )
                # 若尚未彈出目標框，輕點畫面中央鏡頭對準的情報點 (360, 560)
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 560),
                    verify_roi=(100, 380, 520, 660),
                    reason="[情報燈塔] 點擊鏡頭中央對準之情報目標展開行動選單",
                    check_blacklist=True,
                )

            # 進入世界地圖右側「情報」圖示 (668, 862)
            return ActionPlan(
                kind="tap_xy",
                target_xy=(668, 862),
                expected_screen="intel_map_screen",
                poll_timeout_sec=3.0,
                reason="[最佳路徑] 點擊野外右側「情報」(668,862) 開啟燈塔情報地圖（v6.35 延長等待 3.0s 消除野外過場誤判）",
                check_blacklist=False,
            )

        if scr == "intel_map_screen":
            # 1) P0-2 修復：新版情報底部為雙鈕（左灰／藍「全部执行」+ 右鮮綠「一键领取(8)」(528,1202)），同時相容舊版置中單鈕 (360,1202)！
            right_state, right_met = classify_button_state(frame[1156:1246, 370:690])
            if right_state == "green_claim" and right_met.get("green_ratio", 0.0) >= 0.25:
                self._claimed_count += 1
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(528, 1202),
                    verify_roi=(60, 180, 600, 1080),
                    reason="[情報燈塔] 點擊右下鮮綠色「一鍵領取」(528,1202) 領取已完成情報獎勵",
                    check_blacklist=False,
                )
            mid_state, mid_met = classify_button_state(frame[1156:1246, 200:520])
            if mid_state == "green_claim" and mid_met.get("green_ratio", 0.0) >= 0.30:
                # 確認中段非左右雙鈕縫隙（v6.53 AT1a：TLS dst= ＋ countNonZero < 3500 早退免 findContours）
                tls = self._get_hsv_tls()
                b_buf = getattr(tls, "bot_buf", None)
                if b_buf is None:
                    b_buf = (np.empty((100, 680, 3), dtype=np.uint8), np.empty((100, 680), dtype=np.uint8))
                    tls.bot_buf = b_buf
                bot_hsv, gm = b_buf
                cv2.cvtColor(frame[1152:1252, 20:700], cv2.COLOR_BGR2HSV, dst=bot_hsv)
                cv2.inRange(bot_hsv, self._WI_G_LO, self._WI_G_HI, dst=gm)
                if cv2.countNonZero(gm) >= 3500:
                    g_cnts, _ = cv2.findContours(gm, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                    if g_cnts:
                        biggest = max(g_cnts, key=cv2.contourArea)
                        if cv2.contourArea(biggest) >= 3500:
                            gx, gy, gw, gh = cv2.boundingRect(biggest)
                            self._claimed_count += 1
                            return ActionPlan(
                                kind="tap_xy",
                                target_xy=(20 + gx + gw // 2, 1152 + gy + gh // 2),
                                verify_roi=(60, 180, 600, 1080),
                                reason=f"[情報燈塔] 精準鎖定底部綠色「一鍵領取」中心 ({20 + gx + gw // 2},{1152 + gy + gh // 2})",
                                check_blacklist=False,
                            )

            # 1b) v6.5 一鍵「全部执行(N) [體力罐頭]」極速清任務（實測左下藍鈕 (192,1202) blue_ratio=0.82，純體力零鑽石！）
            # v6.43 實圖防護 (084423_551 / 084451_280)：若數字區 (185..300, 1202..1242) 呈現紅字體力不足（如 81<84）或 OCR 數值 > 當前體力，
            # 直接跳過「全部执行」免彈補體力視窗與誤扣派遣配額，改逐顆派遣高優先情報點！
            if self._all_exec_tapped < 1:
                left_state, left_met = classify_button_state(frame[1156:1246, 36:350])
                if left_state == "blue_action" and left_met.get("blue_ratio", 0.0) >= 0.45:
                    tls = self._get_hsv_tls()
                    c_buf = getattr(tls, "cost_buf", None)
                    if c_buf is None:
                        c_buf = (np.empty((40, 115, 3), dtype=np.uint8), np.empty((40, 115), dtype=np.uint8))
                        tls.cost_buf = c_buf
                    cost_hsv, cm = c_buf
                    cv2.cvtColor(frame[1202:1242, 185:300], cv2.COLOR_BGR2HSV, dst=cost_hsv)
                    cv2.inRange(cost_hsv, self._WI_CR1_LO, self._WI_CR1_HI, dst=cm)
                    cost_red_px = cv2.countNonZero(cm)
                    cv2.inRange(cost_hsv, self._WI_CR2_LO, self._WI_CR2_HI, dst=cm)
                    cost_red_px += cv2.countNonZero(cm)
                    if cost_red_px >= 25:
                        self._all_exec_tapped = 1
                    else:
                        import re as _re
                        all_txt = self.fsm.ocr.normalize_zh(
                            self.fsm.ocr.read_roi_text(frame, (36, 1156, 314, 90), single_line=False).text
                        )
                        m_cost = _re.search(r"[)）]\s*(\d+)", all_txt)
                        req_stamina = int(m_cost.group(1)) if m_cost else 0
                        if req_stamina > 0 and self._stamina_val is not None and req_stamina > self._stamina_val:
                            self._all_exec_tapped = 1
                        elif "全部执行" in all_txt and not any(b in all_txt for b in _FORBID_INTEL_WORDS):
                            self._all_exec_tapped += 1
                            self._dispatched_count += 1
                            return ActionPlan(
                                kind="tap_xy",
                                target_xy=(192, 1202),
                                verify_roi=(36, 1156, 314, 90),
                                poll_timeout_sec=1.6,
                                reason=f"[情報燈塔] 點擊左下藍色「{all_txt}」(192,1202) 一鍵免費執行情報任務（純消耗體力、零鑽石）",
                                check_blacklist=False,
                            )

            # 2) 挑選尚未點過且非高戰損冷卻中的金／紫／藍情報點
            if self._dispatched_count < self.max_intel_per_run:
                import time as _time
                now_ts = _time.time()
                pins = self._find_intel_pins(frame)
                for prio, px, py in pins:
                    if any((px - vx) ** 2 + (py - vy) ** 2 <= 42 * 42 for vx, vy in self._visited_pins):
                        continue
                    cell = (px // 28, py // 28)
                    if any(
                        self._UNWINNABLE_PIN_UNTIL.get((cell[0] + dx, cell[1] + dy), 0.0) > now_ts
                        for dx in (-1, 0, 1)
                        for dy in (-1, 0, 1)
                    ):
                        continue
                    self._visited_pins.append((px, py))
                    self._last_pin_xy = (px, py)
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(px, py),
                        verify_roi=(180, 760, 360, 240),
                        poll_timeout_sec=1.8,
                        reason=f"[情報燈塔] 點擊高優先情報點 ({px},{py}, prio={prio})（v6.43 鎖定彈窗底區＋1.8s 消除假逾時）",
                        check_blacklist=False,
                    )

            self._finished = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(46, 44),
                expected_screen="world_map",
                poll_timeout_sec=2.2,
                reason="目前情報點已巡檢處理完畢，點擊左上「←」(46,44) 返回世界地圖（避開頂邊死區與退出彈窗）",
                check_blacklist=False,
            )

        if scr == "intel_pin_popup":
            pin_taps = int(getattr(self, "_pin_popup_taps", 0))
            if pin_taps == 1 and self._clicked_go_view:
                # v6.59 實圖熱修 (00:06:35-36)：剛點「前往查看」正處飛鏡淡出動畫，先等 0.85s 切至 world_map，不再搶點暗幕造成 14x 假失敗！
                self._pin_popup_taps = 2
                return ActionPlan(
                    kind="wait",
                    poll_timeout_sec=0.85,
                    reason="[情報燈塔] 等待「前往查看」彈窗淡出與野外飛鏡完成（v6.59 防搶點暗幕）",
                    check_blacklist=False,
                )
            if pin_taps >= 2:
                self._pin_popup_taps = 0
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 140),
                    expected_screen="intel_map_screen",
                    poll_timeout_sec=1.8,
                    reason="[情報燈塔] 該情報任務彈窗無可執行變化，點擊彈窗外暗幕 (360,140) 退回情報地圖（實測 BACK 無效）",
                    check_blacklist=False,
                )
            self._pin_popup_taps = pin_taps + 1
            self._clicked_go_view = True
            return ActionPlan(
                kind="tap_template",
                template_id="btn_intel_go_view",
                verify_roi=(200, 880, 320, 115),
                poll_timeout_sec=2.6,
                reason="[情報燈塔] 點擊情報任務彈窗藍色「前往查看」（v6.43 鎖定按鈕本體＋2.6s 消除背景動畫提早誤退）",
                check_blacklist=False,
            )

        if scr == "march_deploy_screen":
            # v6.14 實圖定位修復 + v6.53 AT1a：TLS dst= ＋ 互斥 countNonZero 免 bitwise_or 與 np.count_nonzero
            tls = self._get_hsv_tls()
            w_buf = getattr(tls, "warn_buf", None)
            if w_buf is None:
                w_buf = (np.empty((62, 360, 3), dtype=np.uint8), np.empty((62, 360), dtype=np.uint8))
                tls.warn_buf = w_buf
            w_hsv, wm = w_buf
            cv2.cvtColor(frame[575:637, 180:540], cv2.COLOR_BGR2HSV, dst=w_hsv)
            cv2.inRange(w_hsv, self._WI_WR1_LO, self._WI_WR1_HI, dst=wm)
            w_red = cv2.countNonZero(wm)
            cv2.inRange(w_hsv, self._WI_WR2_LO, self._WI_WR2_HI, dst=wm)
            w_red += cv2.countNonZero(wm)
            warn_txt = (
                self.fsm.ocr.normalize_zh(
                    self.fsm.ocr.read_roi_text(frame, (180, 575, 360, 62), single_line=True).text
                )
                if w_red >= 35
                else ""
            )
            if any(k in warn_txt for k in ("胜算较低", "胜算极低", "较弱", "险胜", "惨胜", "可能失败", "难以")):
                if not self._equalized_once:
                    self._equalized_once = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(195, 1190),
                        # v6.58 實圖熱修 (234536_709 -> 234540_218)：鎖定底部士兵比例列 (100/0/0 -> 38/28/34) 並延至 1.8s，消除平均配置假失敗警告！
                        verify_roi=(200, 1065, 440, 62),
                        poll_timeout_sec=1.8,
                        reason=f"[情報燈塔] 偵測到紅字「{warn_txt[:24]}」(red={w_red})，點「平均配置」(195,1190) 平衡盾矛射兵力",
                        check_blacklist=False,
                    )
                if self._last_pin_xy is not None:
                    self._UNWINNABLE_PIN_UNTIL[(self._last_pin_xy[0] // 28, self._last_pin_xy[1] // 28)] = time.time() + 1800.0
                    self._save_unwinnable_pins()
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(48, 44),
                    expected_screen="world_map",
                    poll_timeout_sec=3.2,
                    reason=f"[情報燈塔] 平均配置後仍顯示高戰損風險（{warn_txt[:24]}），寫入 30 分鐘持久化冷卻並點左上返回（v6.58 延至 3.2s 防穿透領主頭像）",
                    check_blacklist=False,
                )

            self._dispatched_count += 1
            # P0-2 修復：修正不存在之 btn_march_deploy，同時支援帶體力版 btn_march_send_stamina 與無體力版 btn_march_send！
            for tpl_send in ("btn_march_send_stamina", "btn_march_send"):
                if self.fsm.matcher.match_one(frame, tpl_send).matched:
                    return ActionPlan(
                        kind="tap_template",
                        template_id=tpl_send,
                        expected_screen="world_map",
                        reason=f"[情報燈塔] 兵力充足，點擊「出征」({tpl_send}) 派遣免費情報隊伍",
                        check_blacklist=False,
                    )
            return ActionPlan(
                kind="tap_xy",
                target_xy=(546, 1214),
                expected_screen="world_map",
                reason="[情報燈塔] 點擊右下藍色「出征」派遣隊伍",
                check_blacklist=True,
                blacklist_roi=(400, 1155, 300, 115),
            )

        # 未知過場／目標彈窗：優先找安全 PvE 動作鈕（營救／探險／出征／領取），找不到即安全返回
        for bx, by, bw, bh in self.fsm.ocr.find_colorful_button_boxes(frame, (80, 420, 560, 740)):
            raw = self.fsm.ocr.read_roi_text(frame, (bx, by, bw, bh), single_line=True).text.strip()
            nt = self.fsm.ocr.normalize_zh(raw)
            if any(b in nt for b in _FORBID_INTEL_WORDS):
                continue
            if any(ok in nt for ok in ("营救", "探险", "讨伐", "出征", "领取", "一键领取", "前往查看")):
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(bx + bw // 2, by + bh // 2),
                    verify_roi=(60, 200, 600, 960),
                    poll_timeout_sec=2.6,
                    blacklist_roi=(bx, by, bw, bh),
                    reason=f"[情報燈塔] 點擊安全 PvE 按鈕「{raw}」（v6.43 延長等待 2.6s 容許野外飛鏡）",
                    check_blacklist=True,
                )

        if scr == "explore_screen":
            # v6.59 實圖熱修 (00:00:09 / 00:02:30)：探險頁按 Android BACK 過場慢重按會直砸退出彈窗，改點左上「←」(48,44) 安全回主城！
            return ActionPlan(
                kind="tap_xy",
                target_xy=(48, 44),
                expected_screen="main_city",
                poll_timeout_sec=2.8,
                reason="情報燈塔於探險頁改點左上「←」(48,44) 安全回主城（v6.59 杜絕 BACK 連按觸發退出彈窗）",
                check_blacklist=False,
            )

        if scr == "furnace_control_panel":
            # v6.59 實圖熱修：誤開熔爐控制面板時點上方空白關閉（消除 5x expected=world_map 警告）
            return ActionPlan(
                kind="tap_xy",
                target_xy=(360, 160),
                expected_screen="main_city",
                poll_timeout_sec=2.0,
                reason="情報燈塔關閉誤開之熔爐面板返回主城（v6.59）",
                check_blacklist=False,
            )

        if scr == "unknown":
            back_arrow = self.fsm.matcher.match_one(frame, "btn_universal_back_arrow")
            if back_arrow.matched:
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(max(44, back_arrow.center[0]), max(42, back_arrow.center[1])),
                    poll_timeout_sec=2.4,
                    reason="情報燈塔於未知頁（如聊天／活動）命中左上「←」返回箭頭，1 步安全脫困（v6.26）",
                    check_blacklist=False,
                )

        return ActionPlan(kind="back", poll_timeout_sec=2.4, reason=f"情報燈塔從 {scr} 安全返回", check_blacklist=False)
