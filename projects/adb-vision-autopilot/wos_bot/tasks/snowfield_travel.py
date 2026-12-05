"""活動與資源妥善利用模組：雪原遊歷推進與免費補給領取（snowfield_travel.py）。

功能與零鑽石安全保證：
1. 從主城展開左側佇列面板（left_sidebar），向下捲動到底檢查「雪原游历（可游历 X/100）」與「游历补给领取（免费领取）」。
2. 進入雪原遊歷畫面後：
   - 若右上角補給 `+` `(624, 42)` 帶紅點，先點開領取上排綠色「免費領取」(575, 595)（嚴格封鎖下排 1,000 鑽石限購！）。
   - 若停留在雪原入口分岔路（見「雪原游历」木牌），點擊右側木牌 `(525, 535)` 進入行駛畫面。
   - 在 `snowfield_travel_screen` 中自動點擊對話推進、點擊安全藍底選項（如「提出决斗」「下一站」「继续」「开始战斗」「跳过」「自动」），
     把累積的 120/100 遊歷補給妥善轉換為專家經驗與技能書，全程 0 鑽石花費！
"""

from __future__ import annotations

import re

import cv2
import numpy as np

from ..city_cache import has_red_badge
from ..path_optimizer import compute_ui_dhash, dhash_hamming
from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation
from .base import TaskModule

_FORBID_TRAVEL = ("钻石", "1000", "1,000", "购买", "充值", "每日限购", "¥", "$")


class SnowfieldTravelTask(TaskModule):
    task_key = "snowfield_travel"
    category = "events"
    display_name = "雪原遊歷自動推進與免費補給（善用遊歷體力換專家經驗）"
    max_steps_per_run = 18
    allow_decide_on_unknown = True

    def on_start(self, fsm: GameStateMachine) -> None:
        self._sidebar_swipes = 0
        self._last_sidebar_dhash = ""
        self._entered_travel = False
        self._supply_popup_opened = False
        self._supply_checked = False
        self._supply_wait_ticks = 0
        self._travel_actions = 0
        self._max_travel_actions = int(self.task_cfg.get("max_actions_per_run", 7))
        self._finished = False

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        scr = obs.screen_id
        frame = obs.snapshot.frame

        if scr == "congrats_dismiss_popup":
            from ..vision.fast_features import fast_gray_mean

            bot_mean = fast_gray_mean(frame[1100:1260, 40:680])
            if bot_mean < 65.0:
                return ActionPlan(kind="tap_xy", target_xy=(360, 1135), reason="關閉遊歷獎勵彈窗", check_blacklist=False)

        if scr == "world_map":
            return ActionPlan(
                kind="tap_template",
                template_id="btn_world_to_city",
                expected_screen="main_city",
                poll_timeout_sec=2.6,
                reason="[雪原遊歷] 從野外世界地圖返回主城以開啟左側佇列",
                check_blacklist=False,
            )

        if scr == "main_city":
            if self._finished:
                return ActionPlan(
                    kind="done",
                    reason=f"雪原遊歷與免費補給巡檢完成（執行 {self._travel_actions} 次推進／領取，零鑽石消耗）",
                )
            # v6.48 實圖熱修 (134422_471)：主城暴風雪期間左側抽屜耳會被冰霜遮擋使模板分數降至 0.69-0.75，比照 collect_resources 直接改點 (17,545) 展開！
            m_open = self.fsm.matcher.match_one(frame, "btn_left_sidebar_open")
            if m_open.matched:
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_left_sidebar_open",
                    expected_screen="left_sidebar",
                    verify_roi=(0, 260, 460, 620),
                    poll_timeout_sec=2.9,
                    reason="展開左側總覽面板檢查雪原遊歷體力與免費補給（v6.66 延至 2.9s 消除展開假逾時）",
                    check_blacklist=False,
                )
            return ActionPlan(
                kind="tap_xy",
                target_xy=(17, 545),
                expected_screen="left_sidebar",
                verify_roi=(0, 260, 460, 620),
                poll_timeout_sec=2.9,
                reason="[v6.48+v6.66 暴風雪防霜備援] 主城左側抽屜耳遭雪霜遮擋，直點 (17,545) 展開左側總覽面板（延至 2.9s）",
                check_blacklist=False,
            )

        if scr == "left_sidebar":
            boxes = self.fsm.ocr.detect_boxes_in_roi(frame, (45, 290, 320, 580))
            travel_y = None
            supply_y = None
            travel_has_ap = False
            for b in boxes:
                nt = self.fsm.ocr.normalize_zh(b.text)
                if "雪原游历" in nt:
                    travel_y = b.center[1] + 10
                elif "可游历" in nt:
                    m = re.search(r"(\d+)\s*/\s*(\d+)", nt)
                    if m and int(m.group(1)) > 0:
                        travel_has_ap = True
                elif "游历补给" in nt:
                    supply_y = b.center[1] + 10

            if travel_y is not None and (travel_has_ap or has_red_badge(frame, (375, max(295, travel_y - 35), 65, 65), min_pixels=8)):
                self._entered_travel = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(403, min(860, travel_y)),
                    verify_roi=(40, 120, 640, 1020),
                    reason="[雪原遊歷] 偵測到可用遊歷體力，跳轉進入雪原遊歷",
                    check_blacklist=False,
                )
            if supply_y is not None and has_red_badge(frame, (375, max(295, supply_y - 35), 65, 65), min_pixels=8):
                self._entered_travel = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(403, min(860, supply_y)),
                    verify_roi=(40, 120, 640, 1020),
                    reason="[雪原遊歷] 偵測到免費遊歷補給紅點，跳轉前往領取",
                    check_blacklist=False,
                )

            cur_sb_dh = compute_ui_dhash(frame, roi=(15, 295, 420, 560))
            reached_bottom = bool(self._last_sidebar_dhash and dhash_hamming(self._last_sidebar_dhash, cur_sb_dh) <= 3)
            # v6.27 對齊 collect_resources 完整 12 組底列關鍵字，若側欄已在最底免再空滑反彈引發收合失敗！
            all_sb_txt = "".join(self.fsm.ocr.normalize_zh(b.text) for b in boxes)
            if travel_y is not None or supply_y is not None or any(
                k in all_sb_txt for k in ("专家", "阵线", "最后", "战争学院", "雪原", "游历", "仓库", "补给", "炼晶", "地心", "宠物", "晨曦")
            ):
                reached_bottom = True
            self._last_sidebar_dhash = cur_sb_dh
            if self._sidebar_swipes < 2 and not reached_bottom:
                self._sidebar_swipes += 1
                return ActionPlan(
                    kind="swipe",
                    swipe_coords=(195, 760, 195, 320, 420),
                    verify_roi=(45, 315, 310, 515),
                    poll_timeout_sec=2.45,
                    reason=f"[雪原遊歷] 向下捲動左側佇列至最底檢查雪原遊歷狀態（v6.51 延長等待至 2.45s 第 {self._sidebar_swipes} 次）",
                    check_blacklist=False,
                )

            self._finished = True
            return ActionPlan(
                kind="tap_template",
                template_id="btn_left_sidebar_close",
                expected_screen="main_city",
                poll_timeout_sec=2.8,
                reason="目前無剩餘遊歷體力或免費補給，收合側欄返回主城（v6.27 延長收合等待 2.8s）",
                check_blacklist=False,
            )

        # 剛點開右上「120/100 +」免費補給領取彈窗 -> 等木框渲染完畢，嚴格只點上排綠色「免費領取」(575, 595)，絕不碰下排 1000 鑽！
        if self._supply_popup_opened and scr != "snowfield_travel_screen":
            from ..vision.fast_features import fast_gray_std

            board_gray_std = fast_gray_std(frame[520:820, 80:640])
            if board_gray_std < 18.0 and self._supply_wait_ticks < 2:
                self._supply_wait_ticks += 1
                return ActionPlan(
                    kind="wait",
                    poll_timeout_sec=0.75,
                    reason=f"[雪原遊歷] 等待免費補給木框內容渲染完畢 (std={board_gray_std:.1f})",
                    check_blacklist=False,
                )
            self._supply_popup_opened = False
            self._supply_checked = True
            row1_txt = self.fsm.ocr.normalize_zh(self.fsm.ocr.read_roi_text(frame, (120, 520, 560, 125), single_line=False).text)
            from ..vision.fast_features import fast_color_excess_ratio

            g_ts = frame[545:640, 490:665]
            g_r = fast_color_excess_ratio(g_ts, 1, 2, 28, 120)
            if g_r >= 0.22 and ("免费" in row1_txt or "领取" in row1_txt) and not any(b in row1_txt for b in _FORBID_TRAVEL):
                self._travel_actions += 1
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(575, 595),
                    verify_roi=(450, 520, 240, 140),
                    reason="[雪原遊歷] 確認上排為免費領取後點擊綠色按鈕 (575,595)（嚴禁碰下排 1000 鑽！）",
                    check_blacklist=False,
                )
            return ActionPlan(
                kind="tap_xy",
                target_xy=(360, 1100),
                verify_roi=(40, 420, 640, 440),
                reason="點擊空白處關閉遊歷補給彈窗返回雪原遊歷",
                check_blacklist=False,
            )

        if scr == "snowfield_travel_screen":
            # 1) 每輪最多檢查 1 次右上「120/100 +」紅點領取免費補給（避免連點誤觸鑽石商店！）
            if not self._supply_checked and has_red_badge(frame, (605, 8, 52, 46), min_pixels=8):
                self._supply_popup_opened = True
                self._supply_checked = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(624, 42),
                    poll_timeout_sec=2.0,
                    verify_roi=(40, 420, 640, 440),
                    reason="[雪原遊歷] 點擊右上「補給 +」(624,42) 領取免費遊歷補給",
                    check_blacklist=False,
                )

            # 檢查剩餘遊歷體力是否已為 0
            ap_txt = self.fsm.ocr.read_roi_text(frame, (505, 16, 115, 42), single_line=True).text.strip()
            m_ap = re.search(r"(\d+)\s*/\s*(\d+)", ap_txt)
            if (m_ap and int(m_ap.group(1)) <= 0) or self._travel_actions >= self._max_travel_actions:
                self._finished = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(48, 40),
                    reason=f"本輪雪原遊歷推進完成 (體力={ap_txt}, 步數={self._travel_actions})，返回主城",
                    check_blacklist=False,
                )

            # 2) 優先點擊事件選項藍／綠鈕（y=920..1155，如「提出决斗」「下一站」「继续」「开始战斗」「领取」，避開右下掛機鈕誤判）
            for bx, by, bw, bh in self.fsm.ocr.find_colorful_button_boxes(frame, (20, 910, 680, 245)):
                raw = self.fsm.ocr.read_roi_text(frame, (bx, by, bw, bh), single_line=False).text.strip()
                nt = self.fsm.ocr.normalize_zh(raw)
                if not nt or any(b in nt for b in _FORBID_TRAVEL):
                    continue
                self._travel_actions += 1
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(bx + bw // 2, by + bh // 2),
                    verify_roi=(40, 560, 640, 680),
                    reason=f"[雪原遊歷] 點擊安全藍色事件卡片／推進按鈕「{raw[:24]}」",
                    check_blacklist=True,
                    blacklist_roi=(bx, by, bw, bh),
                )

            # 3) 若畫面中央有淺藍對話選項框（非飽和深藍），直接點擊 (360, 1065) 推進遊歷劇情
            cb_m = cv2.mean(frame[1020:1120, 60:660])
            if (cb_m[0] - cb_m[2]) >= 22.0:
                self._travel_actions += 1
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 1065),
                    verify_roi=(40, 560, 640, 680),
                    reason="[雪原遊歷] 點擊底部淺藍色事件推進卡片 (360,1065)",
                    check_blacklist=False,
                )

            # 4) 否則點擊右下「自動」按鈕 (632, 1245) 或對話區 (360, 820)
            self._travel_actions += 1
            return ActionPlan(
                kind="tap_xy",
                target_xy=(360, 820),
                verify_roi=(40, 560, 640, 680),
                reason="[雪原遊歷] 點擊推進遊歷劇情對話與事件",
                check_blacklist=False,
            )

        # 雪原入口雙木牌頁（天险游历 / 雪原游历）-> 點擊右側「雪原游历」(525, 535)
        if self._entered_travel and scr == "unknown":
            sign_txt = self.fsm.ocr.normalize_zh(self.fsm.ocr.read_roi_text(frame, (440, 460, 260, 140), single_line=False).text)
            if "雪原游历" in sign_txt:
                if has_red_badge(frame, (605, 8, 52, 46), min_pixels=8):
                    self._supply_popup_opened = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(624, 42),
                        verify_roi=(40, 420, 640, 440),
                        reason="[雪原遊歷] 先領取入口右上免費遊歷補給",
                        check_blacklist=False,
                    )
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(525, 535),
                    expected_screen="snowfield_travel_screen",
                    reason="[雪原遊歷] 點擊右側「雪原遊歷」木牌開始推進",
                    check_blacklist=False,
                )

        if scr in ("explore_screen", "alliance_menu", "chief_profile_screen"):
            self._finished = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(44, 36),
                expected_screen="main_city",
                poll_timeout_sec=3.8,
                reason=f"雪原遊歷從 {scr} 點左上返回箭頭 (48,44) 回主城（v6.30 避免 BACK 觸發退出彈窗）",
                check_blacklist=False,
            )

        # P1-3 修復：嚴禁對任何 unknown 畫面盲點 (48,40)（在主城直接誤開左上「領主檔案」79 次！），統一改走安全 back 返回！
        self._finished = True
        return ActionPlan(kind="back", poll_timeout_sec=1.6, reason=f"雪原遊歷從 {scr} 安全按返回鍵收尾", check_blacklist=False)
