"""循環任務模組：野外搜尋並派遣英雄採集資源（依 strategy.md 資源優先序執行）。

執行流程：
1. 從主城切換至野外世界地圖，開啟左側「搜索」面板。
2. 依 config.yaml 階段優先序（預設中後期：coal -> iron -> wood -> meat）橫向滑動輪播列並選中目標資源。
3. 以 Tier 2 PaddleOCR 讀取右側白框目前等級，自動拉桿調整至 preferred_level（預設 7 級近城滿礦；若附近無礦自動遞減嘗試至 min_level）。
4. 點擊「搜索」跳出資源礦點彈窗（resource_tile_popup）-> 點擊「採集」-> 進入出征畫面點擊「出征」。
5. 若出征佇列已滿，自動安全收起彈窗並返回主城，絕不卡死或誤點其他玩家城池。
"""

from __future__ import annotations

from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation, StepOutcome
from .base import TaskModule

RESOURCE_TEMPLATE_MAP: dict[str, str] = {
    "coal": "icon_search_coal",
    "iron": "icon_search_iron",
    "wood": "icon_search_wood",
    "meat": "icon_search_meat",
}


class GatherResourcesTask(TaskModule):
    """自動於野外搜尋滿礦並派遣英雄採集。"""

    task_key = "gather_resources"
    category = "loop"
    display_name = "派遣英雄野外採集"
    max_steps_per_run = 24
    allow_decide_on_unknown = True

    def __init__(self, config: dict) -> None:
        super().__init__(config)
        stage = str(self.task_cfg.get("stage", "mid_late"))
        prio_key = "early_priority" if stage == "early" else "mid_late_priority"
        raw_list = self.task_cfg.get(prio_key) or ["coal", "iron", "wood", "meat"]
        self._priority_list: list[str] = [str(r) for r in raw_list if str(r) in RESOURCE_TEMPLATE_MAP]
        if not self._priority_list:
            self._priority_list = ["coal", "iron", "wood", "meat"]
        self._rotation_cursor: int = 0

    def on_start(self, fsm: GameStateMachine) -> None:
        self._preferred_lv = int(self.task_cfg.get("preferred_level", 7))
        self._min_lv = int(self.task_cfg.get("min_level", 5))
        self._res_offset = 0
        self._reset_for_current_resource()
        self._march_dispatched = False
        self._queue_full_abort = False
        self._tried_tile_gather = False
        self._gather_tap_failed = False
        self.dispatched_resource: str = ""
        self.dispatched_level: int = 0

    def _reset_for_current_resource(self) -> None:
        self._carousel_swipes = 0
        self._icon_tapped = False
        self._target_lv = self._preferred_lv
        self._level_adjust_tries = 0
        self._awaiting_tile_popup = False

    def _current_resource(self) -> str:
        idx = (self._rotation_cursor + self._res_offset) % len(self._priority_list)
        return self._priority_list[idx]

    def on_step_outcome(self, outcome: StepOutcome) -> None:
        # 若剛在礦點彈窗點擊「採集」，卻未進入 march_deploy_screen（代表行軍佇列已滿），標記安全撤退
        if self._tried_tile_gather and not outcome.success and outcome.screen_after == "resource_tile_popup":
            self._gather_tap_failed = True

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        frame = obs.snapshot.frame
        scr = obs.screen_id

        # 1. 已完成出征或佇列已滿：一路安全返回主城
        if self._march_dispatched or self._queue_full_abort:
            if scr == "main_city":
                status = (
                    f"已派遣採集 ({self.dispatched_resource} Lv.{self.dispatched_level})"
                    if self._march_dispatched
                    else "行軍佇列已滿，略過本輪採集"
                )
                return ActionPlan(kind="done", reason=status)
            if scr == "world_map":
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_world_to_city",
                    expected_screen="main_city",
                    reason="採集作業結束，點擊右下「城鎮」返回主城",
                    check_blacklist=False,
                )
            return ActionPlan(kind="back", reason="收起野外子面板準備返回主城", check_blacklist=False)

        # 2. 從主城進入野外世界地圖（若快取已知行軍佇列滿載倒數中，0 點擊直接跳過免切 3D 世界地圖！）
        if scr == "main_city":
            import time as _time

            rem_wait = int(self.fsm.city_cache.gather_ready_at - _time.time())
            if rem_wait > 5:
                return ActionPlan(
                    kind="done",
                    reason=f"行軍佇列滿載記憶生效中（約 {rem_wait} 秒後再檢），零點擊省去世界地圖切換",
                )
            return ActionPlan(
                kind="tap_template",
                template_id="anchor_main_world_btn",
                expected_screen="world_map",
                reason="從主城點擊右下「野外」切換至世界地圖",
                check_blacklist=False,
            )

        # 3. 在野外世界地圖先檢查左側「行軍 X/Y」是否已滿隊，未滿才開啟搜尋面板
        if scr == "world_map":
            import re as _re
            import time as _time
            from ..city_cache import parse_countdown_seconds

            q_txt = self.fsm.ocr.read_roi_text(frame, (8, 212, 245, 56), single_line=False).text
            m_q = _re.search(r"(\d+)\s*/\s*(\d+)", q_txt)
            if m_q and int(m_q.group(2)) > 0 and int(m_q.group(1)) >= int(m_q.group(2)):
                # 順手讀取左側行軍面板最快回城倒數，設定精準冷卻時間避免每輪白跑世界地圖
                march_txt = self.fsm.ocr.read_roi_text(frame, (8, 260, 255, 195), single_line=False).text
                timers = [
                    s
                    for s in (parse_countdown_seconds(t) for t in _re.findall(r"\d{1,2}:\d{2}:\d{2}", march_txt))
                    if s is not None and s > 0
                ]
                cd_sec = min(900, max(120, min(timers))) if timers else 360
                self.fsm.city_cache.gather_ready_at = _time.time() + float(cd_sec)
                self._queue_full_abort = True
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_world_to_city",
                    expected_screen="main_city",
                    reason=f"野外行軍佇列已滿 ({m_q.group(1)}/{m_q.group(2)})，記憶冷卻 {cd_sec}s 並直接返回主城",
                    check_blacklist=False,
                )
            return ActionPlan(
                kind="tap_template",
                template_id="btn_world_search",
                expected_screen="world_search_panel",
                reason="點擊野外左側「搜索（放大鏡）」開啟資源搜尋面板",
                check_blacklist=False,
            )

        # 相容「收割者／活動怪」佔據搜尋面板首位時底部按鈕變為「追蹤」導致 scr=='unknown' 的情境
        is_event_search_panel = False
        if scr == "unknown":
            tab_txt = self.fsm.ocr.normalize_zh(self.fsm.ocr.read_roi_text(frame, (15, 845, 690, 135), single_line=False).text)
            if any(k in tab_txt for k in ("收割者", "野兽", "巨兽", "生肉", "木材", "煤矿", "铁矿")):
                is_event_search_panel = True

        # 4. 在野外搜尋面板選擇資源種類、設定等級並點擊「搜索」
        if scr == "world_search_panel" or is_event_search_panel:
            # 若上一步已按「搜索」卻仍留在搜尋面板，代表附近無該等級滿礦 -> 自動降一級或換下一種資源
            if self._awaiting_tile_popup:
                self._awaiting_tile_popup = False
                if self._target_lv > self._min_lv:
                    self._target_lv -= 1
                    self._level_adjust_tries = 0
                elif self._res_offset + 1 < len(self._priority_list):
                    self._res_offset += 1
                    self._reset_for_current_resource()
                else:
                    self._queue_full_abort = True
                    return ActionPlan(kind="back", reason="附近暫無可用資源礦點，安全返回主城", check_blacklist=False)

            res_key = self._current_resource()
            tpl_id = RESOURCE_TEMPLATE_MAP[res_key]
            m_icon = self.fsm.matcher.match_one(frame, tpl_id)

            if not m_icon.matched:
                if self._carousel_swipes < 2:
                    self._carousel_swipes += 1
                    return ActionPlan(
                        kind="swipe",
                        swipe_coords=(580, 955, 140, 955, 400),
                        verify_roi=(20, 840, 680, 145),
                        reason=f"於藍色標籤帶橫向滑動輪播列以尋找資源：{res_key}",
                        check_blacklist=False,
                    )
                self._queue_full_abort = True
                return ActionPlan(kind="back", reason=f"找不到資源圖示 {tpl_id}，安全返回", check_blacklist=False)

            if not self._icon_tapped:
                self._icon_tapped = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=m_icon.center,
                    expected_screen="world_search_panel",
                    reason=f"點選目標採集資源圖示：{res_key}",
                    check_blacklist=False,
                )

            # Tier 2 PaddleOCR 讀取右側白框目前資源等級 (1~8)
            cur_lv, _ = self.fsm.ocr.read_integer(frame, (535, 1018, 150, 56))
            if cur_lv is not None and 1 <= cur_lv <= 9 and self._level_adjust_tries < 4:
                if cur_lv < self._target_lv:
                    self._level_adjust_tries += 1
                    if self._target_lv - cur_lv >= 3:
                        return ActionPlan(
                            kind="swipe",
                            swipe_coords=(155, 1046, 445, 1046, 320),
                            expected_screen="world_search_panel",
                            reason=f"將 {res_key} 搜尋等級由 {cur_lv} 拉升至最高等級",
                            check_blacklist=False,
                        )
                    return ActionPlan(
                        kind="tap_template",
                        template_id="btn_search_plus",
                        expected_screen="world_search_panel",
                        reason=f"調高 {res_key} 搜尋等級 ({cur_lv} -> {self._target_lv})",
                        check_blacklist=False,
                    )
                if cur_lv > self._target_lv:
                    self._level_adjust_tries += 1
                    return ActionPlan(
                        kind="tap_template",
                        template_id="btn_search_minus",
                        expected_screen="world_search_panel",
                        reason=f"調降 {res_key} 搜尋等級至近城礦點 ({cur_lv} -> {self._target_lv})",
                        check_blacklist=False,
                    )

            self._awaiting_tile_popup = True
            self.dispatched_resource = res_key
            self.dispatched_level = cur_lv if cur_lv is not None else self._target_lv
            return ActionPlan(
                kind="tap_template",
                template_id="anchor_world_search_btn",
                verify_roi=(140, 220, 440, 480),
                reason=f"點擊「搜索」尋找等級 {self.dispatched_level} 之 {res_key} 資源礦點",
                check_blacklist=False,
            )

        # 5. 找到資源礦點彈窗 -> 點擊「採集」
        if scr == "resource_tile_popup":
            if self._gather_tap_failed:
                self._queue_full_abort = True
                return ActionPlan(kind="back", reason="行軍佇列已滿，關閉礦點彈窗", check_blacklist=False)
            self._tried_tile_gather = True
            return ActionPlan(
                kind="tap_template",
                template_id="btn_tile_gather",
                expected_screen="march_deploy_screen",
                reason=f"已鎖定 {self.dispatched_resource} 礦點，點擊藍色「採集」按鈕",
                check_blacklist=False,
            )

        # 6. 出征部隊配置畫面 -> 點擊右下「出征」
        if scr == "march_deploy_screen":
            self._march_dispatched = True
            self._rotation_cursor = (self._rotation_cursor + 1) % len(self._priority_list)
            return ActionPlan(
                kind="tap_template",
                template_id="btn_march_send",
                expected_screen="world_map",
                reason=f"確認安全採集配置，點擊「出征」派遣 {self.dispatched_resource} 採集隊伍",
                check_blacklist=True,
            )

        return ActionPlan(kind="back", reason=f"從未預期畫面 {scr} 安全返回", check_blacklist=False)
