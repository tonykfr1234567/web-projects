"""每日任務模組：領取每日任務與活躍度寶箱獎勵（daily_missions.py）。

對應規格【一、4 每日：每日任務獎勵】：
1. 由主城點擊左下角任務卷軸（btn_main_missions）開啟任務視窗（daily_missions_screen）。
2. 確保切換至底部右側「每日任務」分頁。
3. 優先點擊綠色「一鍵領取」（btn_daily_claim_all），若僅單筆可領則點擊綠色「領取」（btn_daily_claim_single）。
4. 嚴禁點擊未完成任務的「前往」按鈕，避免跳往非預期課金或消耗介面；完成後關閉視窗返回主城。
"""

from __future__ import annotations

import threading

import cv2
import numpy as np

from ..city_cache import has_red_badge
from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation, StepOutcome
from ..vision.fast_features import classify_button_state, fast_gray_mean
from .base import TaskModule

# v6.54 Benchmark AU3a：活躍寶箱金光偵測常數＋TLS dst=＋cv2.countNonZero（1,069.50->934.50ms 快 1.14x、誤差 0.00）
_DM_GLOW_LO = np.array([15, 135, 215], dtype=np.uint8)
_DM_GLOW_HI = np.array([38, 255, 255], dtype=np.uint8)
_DM_TLS = threading.local()


class DailyMissionsTask(TaskModule):
    task_key = "daily_missions"
    category = "daily"
    display_name = "領取每日任務獎勵"
    max_steps_per_run = 18

    # 每日任務進度條上／下方 7 顆活躍度寶箱精準座標 (門檻積分, (cx, cy))
    _ACTIVITY_CHESTS = (
        (40, (172, 262)),
        (80, (238, 424)),
        (120, (305, 262)),
        (160, (373, 424)),
        (215, (460, 262)),
        (270, (552, 424)),
        (325, (644, 262)),
    )

    def on_start(self, fsm: GameStateMachine) -> None:
        self._entered = False
        self._switched_daily_tab = False
        self._growth_claim_attempts = 0
        self._claim_attempts = 0
        self._tapped_chests: set[int] = set()
        self._finished = False

    def on_step_outcome(self, outcome: StepOutcome) -> None:
        if outcome.screen_after == "daily_missions_screen":
            self._entered = True

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        scr = obs.screen_id
        frame = obs.snapshot.frame

        if scr == "congrats_dismiss_popup":
            return ActionPlan(
                kind="tap_xy",
                target_xy=(360, 1135),
                reason="關閉每日任務／活躍度寶箱獲得獎勵彈窗",
                check_blacklist=False,
            )

        if scr == "main_city":
            if self._finished:
                return ActionPlan(kind="done", reason="已完成每日任務、成長任務與活躍度寶箱領取")
            if not self._entered and not has_red_badge(frame, (44, 992, 50, 42), min_pixels=12):
                return ActionPlan(kind="done", reason="左下角任務卷軸無紅點徽章，零點擊秒跳過")
            m_scroll = self.fsm.matcher.match_one(frame, "btn_main_missions")
            if m_scroll.matched:
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_main_missions",
                    expected_screen="daily_missions_screen",
                    poll_timeout_sec=2.6,
                    reason="開啟左下角每日任務面板（v6.63 延至 2.6s 消除彈窗載入假逾時）",
                )
            return ActionPlan(
                kind="tap_xy",
                target_xy=(48, 1038),
                expected_screen="daily_missions_screen",
                poll_timeout_sec=2.6,
                blacklist_roi=(4, 998, 92, 84),
                reason="點擊主城左下角任務卷軸（v6.63 延至 2.6s）",
            )

        if scr == "daily_missions_screen":
            self._entered = True
            # v6.68 0.05ms 底部分頁亮度差優先守衛（實測已選中「每日任務」右頁亮度 ~204 vs 左頁 ~126，差距 +78）：
            # 若已在「每日任務」直接略過標題 OCR，杜絕 09:24:50 已在每日分頁仍誤點切換假失敗！
            right_tab_luma = fast_gray_mean(frame[1110:1165, 410:540])
            left_tab_luma = fast_gray_mean(frame[1110:1165, 180:310])
            if right_tab_luma >= left_tab_luma + 35.0:
                is_growth = False
            else:
                # P1-2 修復：完整涵蓋標題文字區 (262, 74, 196, 100)，不再將「每日任务／成长任务」腰斬！
                is_growth = self.fsm.matcher.match_one(frame, "anchor_growth_missions_title").matched
                if not is_growth and not self._switched_daily_tab:
                    title_res = self.fsm.ocr.read_roi_text(frame, (262, 74, 196, 100), single_line=True)
                    is_growth = "成长" in self.fsm.ocr.normalize_zh(title_res.text)

            # 若停在「成長任務」，先領完所有綠色「領取」按鈕（消除左下常駐紅數字 1），再切換至「每日任務」！
            if is_growth and not self._switched_daily_tab:
                if self._growth_claim_attempts < 3:
                    m_g_single = self.fsm.matcher.match_one(frame, "btn_daily_claim_single")
                    if m_g_single.matched:
                        self._growth_claim_attempts += 1
                        return ActionPlan(
                            kind="tap_template",
                            template_id="btn_daily_claim_single",
                            verify_roi=(60, 400, 620, 600),
                            poll_timeout_sec=2.2,
                            reason="於「成長任務」分頁點擊已完成任務綠色「領取」",
                        )
                    for bx, by, bw, bh in self.fsm.ocr.find_colorful_button_boxes(frame, (480, 380, 220, 680))[:3]:
                        st_b, _ = classify_button_state(frame[by : by + bh, bx : bx + bw])
                        if st_b == "green_claim":
                            t_b = self.fsm.ocr.normalize_zh(
                                self.fsm.ocr.read_roi_text(frame, (bx, by, bw, bh), single_line=True).text
                            )
                            if "领取" in t_b and "前往" not in t_b:
                                self._growth_claim_attempts += 1
                                return ActionPlan(
                                    kind="tap_xy",
                                    target_xy=(bx + bw // 2, by + bh // 2),
                                    verify_roi=(60, 380, 620, 680),
                                    poll_timeout_sec=2.2,
                                    blacklist_roi=(bx, by, bw, bh),
                                    reason="於「成長任務」點擊綠色「領取」消除左下紅點",
                                )
                self._switched_daily_tab = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(478, 1138),
                    verify_roi=(60, 180, 600, 860),
                    poll_timeout_sec=2.4,
                    blacklist_roi=(410, 1104, 180, 72),
                    reason="切換至底部右側「每日任務」分頁（v6.63 精準居中＋改驗內文區與 2.4s 消除切換假失敗）",
                )

            self._switched_daily_tab = True

            if self._claim_attempts < 3:
                m_all = self.fsm.matcher.match_one(frame, "btn_daily_claim_all")
                if m_all.matched:
                    self._claim_attempts += 1
                    return ActionPlan(
                        kind="tap_template",
                        template_id="btn_daily_claim_all",
                        verify_roi=(60, 220, 600, 860),
                        poll_timeout_sec=2.6,
                        reason="點擊每日任務「一鍵領取」（v6.68 延至 2.6s 消除恭喜獲得載入假逾時）",
                    )

                m_single = self.fsm.matcher.match_one(frame, "btn_daily_claim_single")
                if m_single.matched:
                    self._claim_attempts += 1
                    return ActionPlan(
                        kind="tap_template",
                        template_id="btn_daily_claim_single",
                        verify_roi=(60, 440, 620, 520),
                        poll_timeout_sec=2.6,
                        reason="點擊單筆已完成每日任務「領取」（v6.68 延至 2.6s）",
                    )

            # P1-2 修復：檢查進度條上／下方 7 顆活躍度寶箱（40~325 分），達標且發光／未開即點擊領取！
            act_score, _ = self.fsm.ocr.read_integer(frame, (32, 370, 92, 48))
            if act_score is not None and act_score >= 40:
                for thresh, (cx, cy) in self._ACTIVITY_CHESTS:
                    if thresh > act_score or thresh in self._tapped_chests:
                        continue
                    # 達標尚未領取之寶箱帶有強烈金黃發光光暈（H:15..36, S>=135, V>=215）或紅點角標
                    patch = frame[max(0, cy - 42) : min(1280, cy + 36), max(0, cx - 42) : min(720, cx + 42)]
                    if patch.size > 0:
                        # v6.66 Benchmark BG4a：直接連續 cvtColor/inRange 取代固定 84x84 跨距切片（1,690.61->1,530.98ms 快 1.10x、0/56 差異）
                        ph, pw = patch.shape[:2]
                        hsv_p = cv2.cvtColor(patch, cv2.COLOR_BGR2HSV)
                        glow_ratio = float(cv2.countNonZero(cv2.inRange(hsv_p, _DM_GLOW_LO, _DM_GLOW_HI))) / float(ph * pw)
                        has_dot = has_red_badge(frame, (cx - 40, cy - 45, 85, 70), min_pixels=6)
                        if glow_ratio >= 0.08 or has_dot:
                            self._tapped_chests.add(thresh)
                            return ActionPlan(
                                kind="tap_xy",
                                target_xy=(cx, cy),
                                verify_roi=(80, 180, 560, 400),
                                poll_timeout_sec=1.0,
                                reason=f"活躍度已達 {act_score}，點擊領取 {thresh} 分活躍度寶箱 ({cx},{cy})",
                                check_blacklist=False,
                            )

            # 無更多綠色領取鈕與發光寶箱，關閉面板回主城
            self._finished = True
            m_close = self.fsm.matcher.match_one(frame, "btn_daily_close_x")
            if m_close.matched:
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_daily_close_x",
                    expected_screen="main_city",
                    poll_timeout_sec=3.0,
                    reason="每日任務與活躍度寶箱已領取完畢，關閉視窗返回主城（v6.68 延至 3.0s）",
                    check_blacklist=False,
                )
            return ActionPlan(
                kind="back",
                expected_screen="main_city",
                poll_timeout_sec=3.0,
                reason="每日任務領取完畢，按返回鍵回到主城（v6.68 延至 3.0s）",
                check_blacklist=False,
            )

        return ActionPlan(kind="back", reason=f"每日任務於非預期畫面 ({scr}) 安全返回", check_blacklist=False)
