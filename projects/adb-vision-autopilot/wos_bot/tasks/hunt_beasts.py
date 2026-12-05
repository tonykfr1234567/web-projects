"""活動任務模組：打野怪（hunt_beasts.py，含領主體力下限保護）。

對應規格【一、4 活動：打野怪（設體力下限）】：
1. 於主城透過 Tier 2 PaddleOCR 讀取左上角領主體力罐頭數值 ROI `(24, 96, 70, 28)`。
2. 若目前體力低於 `config.yaml` 設定之 `min_stamina`（預設 120），立即記錄並結束任務，保留體力供活動（如烈焰獠牙）使用。
3. 支援 `preserve_above_cap`（預設 true）：當玩家刻意囤積超過上限（> 200，例如為「烈焰獠牙」活動屯滿 360 罐頭體力）時，可選擇保護屯體或僅巡檢搜尋面板，絕不誤燒活動儲備體力；若設為 false 則自動搜尋野獸並派遣空閒部隊討伐。
4. 全程遵守聯盟公告：絕不觸碰野外「燈塔情報」圖示。
"""

from __future__ import annotations

from typing import Optional

from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation, StepOutcome
from ..vision.fast_features import classify_button_state
from .base import TaskModule


class HuntBeastsTask(TaskModule):
    task_key = "hunt_beasts"
    category = "events"
    display_name = "野外打野怪"
    max_steps_per_run = 16
    allow_decide_on_unknown = True

    _STAMINA_ROI = (24, 96, 70, 28)

    def on_start(self, fsm: GameStateMachine) -> None:
        self.min_stamina: int = int(self.task_cfg.get("min_stamina", 120))
        # 當領主體力超過自然回復上限 200（代表玩家吃罐頭屯體備戰烈焰獠牙等活動）時，預設保護不消耗出征
        self.protect_hoarded_stamina: bool = bool(self.task_cfg.get("protect_hoarded_stamina", True))
        self._stamina_read: Optional[int] = None
        self._swiped_carousel = False
        self._selected_beast = False
        self._searched_once = False
        self._finished = False

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        scr = obs.screen_id
        frame = obs.snapshot.frame

        if scr == "main_city":
            if self._finished:
                return ActionPlan(
                    kind="done",
                    reason=f"打野怪任務完成（目前領主體力={self._stamina_read}，設定下限={self.min_stamina}）",
                )

            if self._stamina_read is None:
                val, raw = self.fsm.ocr.read_hud_integer(frame, self._STAMINA_ROI)
                if val is None:
                    import re as _re
                    fb_raw = self.fsm.ocr.read_roi_text(frame, self._STAMINA_ROI, single_line=True)
                    m_fb = _re.search(r"\d+", fb_raw.text or "")
                    if m_fb:
                        val = int(m_fb.group(0))
                        raw = fb_raw
                self._stamina_read = val
                self.fsm.log.info(
                    "[hunt_beasts] OCR 讀取左上角領主體力：%s (raw='%s', min_stamina=%d)",
                    val,
                    raw.text,
                    self.min_stamina,
                )
                # v6.44 實圖修復 (093834_899)：體力 OCR 讀為 None（如單碼 8 或轉場遮擋）嚴禁當成充足出海，安全略過避免觸發含 300 鑽石之「获取更多」補體力窗！
                if val is None:
                    self._finished = True
                    return ActionPlan(
                        kind="done",
                        reason="無法辨識左上角領主體力數值 (None)，安全略過本輪打野怪以防誤觸補體力視窗",
                    )
                if val < self.min_stamina:
                    self._finished = True
                    return ActionPlan(
                        kind="done",
                        reason=f"目前領主體力 {val} 低於設定下限 {self.min_stamina}，保留體力跳過打野怪",
                    )
                if self.protect_hoarded_stamina and val > 200:
                    self._finished = True
                    return ActionPlan(
                        kind="done",
                        reason=f"偵測到玩家囤積高體力 ({val} > 200，備戰活動)，主城零點擊直接保護屯體跳過",
                    )

            return ActionPlan(
                kind="tap_template",
                template_id="anchor_main_world_btn",
                expected_screen="world_map",
                reason=f"領主體力 ({self._stamina_read}) 充足，切換至野外世界地圖搜尋野獸",
            )

        if scr == "world_map":
            if self._finished:
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_world_to_city",
                    expected_screen="main_city",
                    reason="打野怪流程結束，從野外返回主城",
                )

            if self._searched_once:
                # 搜尋後鏡頭已定位至目標野獸於畫面中央 (360, 560)
                if self.protect_hoarded_stamina and (self._stamina_read or 0) > 200:
                    self._finished = True
                    return ActionPlan(
                        kind="tap_template",
                        template_id="btn_world_to_city",
                        expected_screen="main_city",
                        reason=(
                            f"已定位目標野獸，偵測到玩家囤積高體力 ({self._stamina_read} > 200，備戰烈焰獠牙)，"
                            "保護屯體不消耗出征，安全返回主城"
                        ),
                    )
                self._finished = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 560),
                    verify_roi=(180, 420, 360, 360),
                    blacklist_roi=(240, 500, 240, 140),
                    reason="點擊畫面中央定位之野獸開啟攻擊面板",
                )

            return ActionPlan(
                kind="tap_template",
                template_id="btn_world_search",
                expected_screen="world_search_panel",
                reason="開啟野外搜尋面板（嚴格避開燈塔情報）",
            )

        if scr == "beast_attack_popup":
            if self.protect_hoarded_stamina and (self._stamina_read or 0) > 200:
                self._finished = True
                return ActionPlan(
                    kind="back",
                    verify_roi=(140, 200, 440, 475),
                    poll_timeout_sec=0.8,
                    reason=(
                        f"已精準定位目標野獸，偵測到玩家囤積高體力 ({self._stamina_read} > 200，備戰烈焰獠牙)，"
                        "保護屯體不消耗出征，關閉彈窗返回主城"
                    ),
                    check_blacklist=False,
                )
            self._finished = True
            return ActionPlan(
                kind="tap_template",
                template_id="btn_beast_attack",
                expected_screen="march_deploy_screen",
                reason="點擊橘色「攻擊」按鈕派遣部隊討伐野獸",
            )

        if scr == "world_search_panel":
            if self._finished:
                return ActionPlan(
                    kind="back",
                    expected_screen="world_map",
                    poll_timeout_sec=0.8,
                    reason="收合野外搜尋面板準備回主城",
                    check_blacklist=False,
                )
            m_beast = self.fsm.matcher.match_one(frame, "icon_search_beast")
            if not m_beast.matched and not self._swiped_carousel:
                self._swiped_carousel = True
                return ActionPlan(
                    kind="swipe",
                    swipe_coords=(120, 910, 620, 910, 280),
                    verify_roi=(10, 838, 700, 148),
                    poll_timeout_sec=0.8,
                    reason="向右滑動搜尋類別列以顯示「野獸」圖示",
                    check_blacklist=False,
                )

            if not self._selected_beast:
                self._selected_beast = True
                if m_beast.matched:
                    return ActionPlan(
                        kind="tap_template",
                        template_id="icon_search_beast",
                        verify_roi=(10, 838, 700, 148),
                        poll_timeout_sec=0.75,
                        reason="選擇「野獸」搜尋類別",
                    )
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(295, 915),
                    verify_roi=(10, 838, 700, 148),
                    poll_timeout_sec=0.75,
                    blacklist_roi=(230, 855, 130, 120),
                    reason="點擊「野獸」搜尋圖示",
                )

            self._searched_once = True
            return ActionPlan(
                kind="tap_template",
                template_id="anchor_world_search_btn",
                expected_screen="beast_attack_popup",
                verify_roi=(140, 200, 440, 475),
                poll_timeout_sec=1.5,
                reason="點擊底部藍色「搜索」定位野獸彈窗",
            )

        if scr == "march_deploy_screen":
            self._finished = True
            # P0-3 修復：優先匹配帶體力罐頭遮罩模板 btn_march_send_stamina，次選 btn_march_send，末選藍鈕＋OCR「出征」保底！
            for tpl_send in ("btn_march_send_stamina", "btn_march_send"):
                if self.fsm.matcher.match_one(frame, tpl_send).matched:
                    return ActionPlan(
                        kind="tap_template",
                        template_id=tpl_send,
                        expected_screen="world_map",
                        reason=f"派遣部隊出征討伐野獸 ({tpl_send})",
                        check_blacklist=False,
                    )
            btn_st, _ = classify_button_state(frame[1170:1260, 410:690])
            if btn_st == "blue_action":
                ocr_send = self.fsm.ocr.normalize_zh(
                    self.fsm.ocr.read_roi_text(frame, (410, 1165, 280, 95), single_line=False).text
                )
                if "出征" in ocr_send:
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(546, 1214),
                        expected_screen="world_map",
                        blacklist_roi=(400, 1160, 300, 110),
                        reason="確認右下藍色「出征」按鈕後派遣部隊討伐野獸",
                        check_blacklist=True,
                    )
            return ActionPlan(kind="back", expected_screen="world_map", reason="未見可點藍色出征鈕，安全返回野外", check_blacklist=False)

        if scr == "unknown":
            # v6.44 實圖修復 (093834_899 / 093835_532)：偵測到「获取更多」領主體力不足彈窗（內含 300 鑽石購買按鈕），
            # 嚴禁點擊內容按鈕，直接點擊右上角 X (665,130) 關閉並立即結束打野怪任務！
            hdr_txt = self.fsm.ocr.normalize_zh(
                self.fsm.ocr.read_roi_text(frame, (220, 95, 280, 70), single_line=True).text
            )
            if "获取更多" in hdr_txt or "体力" in hdr_txt:
                self._finished = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(665, 130),
                    verify_roi=(180, 95, 360, 100),
                    poll_timeout_sec=1.8,
                    reason="[v6.44 零鑽石防護] 偵測到體力不足「获取更多」彈窗，直點右上 X (665,130) 關閉並結束打野怪",
                    check_blacklist=False,
                )

        self._finished = True
        return ActionPlan(kind="back", reason=f"打野怪任務於畫面 ({scr}) 安全返回", check_blacklist=False)
