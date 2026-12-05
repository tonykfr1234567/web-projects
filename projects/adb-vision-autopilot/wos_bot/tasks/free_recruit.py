"""每日任務模組：免費英雄招募（free_recruit.py）。

對應規格【一、4 每日：免費招募】與【七、安全】：
1. 由主城點擊底部「英雄」（nav_heroes）-> 點擊右下角「英雄招募」（btn_heroes_recruit_entry）。
2. 在「英雄招募」畫面（recruit_screen），透過「綠色免費模板比對＋OCR 雙重驗證」僅點擊明確帶有「免費／免费」字樣的招募鈕。
3. 嚴格禁止點擊消耗銀鑰匙、金鑰匙或鑽石的「招募1次／招募10次」黃色按鈕！
4. 招募展示畫面出現時自動點擊確定／返回，結束後乾淨退回主城。
"""

from __future__ import annotations

import time

from ..city_cache import parse_countdown_seconds
from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation, StepOutcome
from .base import TaskModule


class FreeRecruitTask(TaskModule):
    task_key = "free_recruit"
    category = "daily"
    display_name = "免費英雄招募"
    max_steps_per_run = 14
    allow_decide_on_unknown = True

    # 招募畫面兩張卡片左側單抽按鈕 ROI（高級招募 y=808、史詩招募 y=1168）
    _FREE_BTN_ROIS = [
        ("高級招募", (46, 808, 292, 84)),
        ("史詩招募", (46, 1168, 292, 84)),
    ]

    def on_start(self, fsm: GameStateMachine) -> None:
        self._entered_recruit = False
        self._recruited_count = 0
        self._finished = False

    def on_step_outcome(self, outcome: StepOutcome) -> None:
        if outcome.screen_after == "recruit_screen":
            self._entered_recruit = True

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        scr = obs.screen_id
        frame = obs.snapshot.frame

        if scr == "main_city":
            if self._finished:
                return ActionPlan(
                    kind="done",
                    reason=f"免費招募檢查完成（本輪免費招募 {self._recruited_count} 次，零鑰匙／零鑽石消耗）",
                )
            rem = int(self.fsm.city_cache.free_recruit_ready_at - time.time())
            if rem > 10:
                return ActionPlan(
                    kind="done",
                    reason=f"免費招募尚在冷卻倒數中（剩餘約 {rem // 60} 分鐘），零點擊秒跳過",
                )
            return ActionPlan(
                kind="tap_template",
                template_id="nav_heroes",
                expected_screen="heroes_screen",
                reason="開啟底部「英雄」列表準備檢查免費招募",
            )

        if scr == "heroes_screen":
            if self._finished:
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(44, 36),
                    expected_screen="main_city",
                    poll_timeout_sec=3.6,
                    reason="已完成免費招募檢查，點左上「←」(44,36) 從英雄列表返回主城（v6.68 居中＋延至 3.6s 防穿透領主頭像）",
                    check_blacklist=False,
                )
            m_entry = self.fsm.matcher.match_one(frame, "btn_heroes_recruit_entry")
            if m_entry.matched:
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_heroes_recruit_entry",
                    expected_screen="recruit_screen",
                    poll_timeout_sec=3.0,
                    blacklist_roi=(380, 1150, 310, 110),
                    reason="點擊右下角「英雄招募」入口（v6.68 延至 3.0s 消除進頁假逾時）",
                )
            return ActionPlan(
                kind="tap_xy",
                target_xy=(534, 1210),
                expected_screen="recruit_screen",
                poll_timeout_sec=3.0,
                blacklist_roi=(380, 1150, 310, 110),
                reason="點擊英雄列表右下角「英雄招募」（v6.68 延至 3.0s）",
            )

        if scr == "recruit_screen":
            from ..city_cache import has_red_badge

            self._entered_recruit = True
            # 0) 優先領取右側發光「積分寶箱」(658, 448) 免費積分獎勵！
            if has_red_badge(frame, (655, 395, 58, 55), min_pixels=8):
                self._recruited_count += 1
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(658, 448),
                    verify_roi=(180, 220, 360, 560),
                    reason="偵測到英雄招募右側「積分寶箱」紅點，免費領取積分寶箱",
                    check_blacklist=False,
                )

            if self._recruited_count < 3:
                from ..vision.fast_features import fast_green_dual_excess_ratio

                # 雙重安全鎖：1) 局部按鈕必須為綠色調（非消耗鑰匙的黃色鈕） 2) OCR 必須明確讀出「免费」
                for pool_name, btn_roi in self._FREE_BTN_ROIS:
                    crop, (rx, ry, rw, rh) = self.fsm.ocr.crop_roi(frame, btn_roi)
                    # v6.52 Benchmark AS3a：3x extractChannel 原地飽和減法取代 int16 NumPy（快 3.41x、誤差 0.00）
                    green_ratio = fast_green_dual_excess_ratio(crop, 35, 25, 130)
                    if green_ratio < 0.25:
                        continue

                    ocr_res = self.fsm.ocr.read_roi_text(frame, btn_roi, single_line=False)
                    norm_txt = self.fsm.ocr.normalize_zh(ocr_res.text)
                    blocked, _ = self.fsm.ocr.check_text_blacklisted(ocr_res.text)
                    if not blocked and "免费" in norm_txt:
                        self._recruited_count += 1
                        cx = rx + rw // 2
                        cy = ry + rh // 2
                        return ActionPlan(
                            kind="tap_xy",
                            target_xy=(cx, cy),
                            verify_roi=(60, 180, 600, 960),
                            blacklist_roi=btn_roi,
                            reason=f"偵測到「{pool_name}」綠色免費按鈕 (OCR='{ocr_res.text}')，執行免費單抽",
                        )

            # P1-3 修復：讀取高級招募（5 分鐘）與史詩招募真實倒數，不再硬截斷為 300s 導致兩池均需等待數小時卻每 5 分鐘白跑！
            cds = []
            for cd_roi in ((30, 752, 320, 52), (30, 1110, 320, 56)):
                cd_sec = parse_countdown_seconds(self.fsm.ocr.read_roi_text(frame, cd_roi, single_line=True).text)
                if cd_sec is not None and cd_sec > 0:
                    cds.append(cd_sec)
            if cds:
                self.fsm.city_cache.free_recruit_ready_at = time.time() + min(min(cds), 3600)
            else:
                self.fsm.city_cache.free_recruit_ready_at = time.time() + 1800
            self._finished = True
            return ActionPlan(
                kind="back",
                expected_screen="heroes_screen",
                poll_timeout_sec=2.6,
                reason="目前無可用免費招募次數（已記錄最長 5 分鐘冷卻倒數），安全返回英雄列表（v6.52 延長等待至 2.6s 消除 3D 載入假逾時）",
                check_blacklist=False,
            )

        # 若剛抽完英雄處於動畫／結算展示頁（認不出錨點或恭喜獲得頁），按返回鍵退回 recruit_screen
        return ActionPlan(
            kind="back",
            reason=f"免費招募動畫或結算頁 ({scr}) 安全返回",
            check_blacklist=False,
        )
