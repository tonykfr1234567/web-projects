"""循環任務模組：治療傷兵（heal_wounded.py）。

對應規格【一、4 循環：治療傷兵】：
1. 在主城優先檢查左上角「軍醫所」區域與右下角是否出現紅色傷兵治療氣泡，並搭配左側總覽面板確認傷兵狀態。
2. 若無傷兵（日常和平狀態），零多餘點擊直接完成返回。
3. 若有傷兵進入治療面板，嚴格只點擊右側藍色正常「治療」與聯盟互助握手鈕，絕不點擊左側「立即治療（鑽石）」。
"""

from __future__ import annotations

from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation, StepOutcome
from .base import TaskModule


class HealWoundedTask(TaskModule):
    task_key = "heal_wounded"
    category = "loop"
    display_name = "治療傷兵"
    max_steps_per_run = 10

    def on_start(self, fsm: GameStateMachine) -> None:
        self._checked_sidebar = False
        self._jumped_infirmary = False
        self._healed = False
        self._finished = False

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        scr = obs.screen_id
        frame = obs.snapshot.frame

        if scr == "main_city":
            if self._finished:
                msg = "已啟動傷兵治療並請求盟友互助" if self._healed else "目前軍醫所無傷兵需治療"
                return ActionPlan(kind="done", reason=msg)

            # 1) 看到主城「軍醫所傷兵」懸浮圖像立即點擊（不用繞去開左側總覽面板）
            hit = self.fsm.city_cache.detect_city_bubble(frame, self.fsm.matcher, only_template="bubble_infirmary_wounded")
            if hit is not None:
                self.fsm.city_cache.mark_bubble_tapped(hit.center, cooldown_sec=35.0)
                bx, by = hit.center
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(bx, by),
                    verify_roi=(max(0, bx - 100), max(0, by - 100), 200, 200),
                    poll_timeout_sec=0.75,
                    reason=f"看到主城軍醫所傷兵氣泡 {hit.center} 立即點擊處理",
                    check_blacklist=False,
                )

            if self._jumped_infirmary:
                self._jumped_infirmary = False
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(485, 875),
                    verify_roi=(100, 300, 520, 880),
                    blacklist_roi=(425, 820, 120, 120),
                    reason="點擊軍醫所圓環右側「治療」按鈕",
                )

            # 2) 若左側總覽快取剛掃描過且確認無傷兵，0 點擊直接結束（消除重複開關側欄！）
            if self.fsm.city_cache.sidebar_is_fresh(max_age_sec=90.0) and not self.fsm.city_cache.has_wounded:
                self._finished = True
                return ActionPlan(kind="done", reason="快取確認目前無傷兵需治療，免重複開左側面板")

            if not self._checked_sidebar:
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_left_sidebar_open",
                    expected_screen="left_sidebar",
                    reason="展開左側佇列面板檢查是否有傷兵待治療",
                )

            self._finished = True
            return ActionPlan(kind="done", reason="軍醫所無傷兵佇列，巡檢完成")

        if scr == "left_sidebar":
            self._checked_sidebar = True
            boxes = self.fsm.ocr.detect_boxes_in_roi(frame, (20, 290, 380, 580))
            for b in boxes:
                nt = self.fsm.ocr.normalize_zh(b.text)
                if "伤兵" in nt or "军医" in nt or "治疗" in nt:
                    # 排除「大熔爐／建築佇列」正在升級軍醫所的文字
                    if "升级" in nt:
                        continue
                    self._jumped_infirmary = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(405, b.center[1] + 12),
                        expected_screen="main_city",
                        blacklist_roi=(370, b.center[1] - 18, 70, 56),
                        reason=f"左側面板偵測到傷兵項目 ({b.text})，跳轉前往軍醫所",
                    )

            self._finished = True
            return ActionPlan(
                kind="back",
                expected_screen="main_city",
                reason="目前無任何傷兵待治療，收合左側總覽面板",
                check_blacklist=False,
            )

        if scr == "heal_troops_screen":
            from ..vision.fast_features import fast_color_excess_ratio

            right_roi = (444, 1174, 250, 94)
            crop, _ = self.fsm.ocr.crop_roi(frame, right_roi)
            blue_ratio = fast_color_excess_ratio(crop, 0, 2, 25, 150)
            ocr_res = self.fsm.ocr.read_roi_text(frame, right_roi, single_line=False)
            norm_txt = self.fsm.ocr.normalize_zh(ocr_res.text)
            blocked, _ = self.fsm.ocr.check_text_blacklisted(ocr_res.text)
            if blue_ratio >= 0.22 and not blocked and ("立即" not in norm_txt) and ("加速" not in norm_txt) and ("治疗" in norm_txt or ":" in norm_txt):
                self._healed = True
                self._finished = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(570, 1220),
                    expected_screen="main_city",
                    poll_timeout_sec=1.2,
                    blacklist_roi=right_roi,
                    reason=f"點擊右側藍色免費資源「治療」按鈕 (OCR='{ocr_res.text}')",
                )
            self._finished = True
            return ActionPlan(kind="back", expected_screen="main_city", poll_timeout_sec=0.9, reason="關閉治療面板返回主城", check_blacklist=False)

        # 若已進入軍醫所治療面板：僅點右側藍色正常「治療」鈕 (x >= 380)，禁點左側立即完成
        boxes = self.fsm.ocr.detect_boxes_in_roi(frame, (370, 960, 320, 260))
        for b in boxes:
            nt = self.fsm.ocr.normalize_zh(b.text)
            blocked, _ = self.fsm.ocr.check_text_blacklisted(b.text)
            if not blocked and "治疗" in nt and "立即" not in nt:
                self._healed = True
                self._finished = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=b.center,
                    verify_roi=(120, 600, 480, 600),
                    blacklist_roi=b.bbox,
                    reason="點擊右側藍色免費資源「治療」按鈕",
                )

        self._finished = True
        return ActionPlan(kind="back", reason=f"傷兵面板檢查結束 ({scr})，安全返回主城", check_blacklist=False)
