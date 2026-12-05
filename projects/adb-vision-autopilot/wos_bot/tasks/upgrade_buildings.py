"""循環任務模組：依優先序清單升級建築（upgrade_buildings.py）。

對應規格【一、4 循環：升級建築（依優先序清單）】與【五、遊戲知識（strategy.md 熔爐優先）】：
1. 讀取 `config.yaml` 之 `building_priority`（1.大熔爐 -> 2.大使館 -> 3.盾兵營 -> 4.科研所 -> 5.射手營 -> 6.矛兵營 -> 7.指揮部 -> 8.軍醫所）。
2. 由主城展開左側佇列總覽面板（left_sidebar），檢查「建築佇列」兩條隊列是否皆忙碌或有「空閒中」佇列。
3. 若有空閒佇列，點擊跳轉並開啟「升級」預覽面板（building_upgrade_screen）：
   - 嚴格只允許點擊右側藍色正常資源「升級」鈕（x=522, y=1126），雙重攔截左側黃色「立即完成（鑽石）」鈕！
   - 內建高戰火晶帳號保護（`protect_fire_crystals: true`）：當偵測到升級面板需消耗稀有「火晶／精煉火晶」且非白名單核心建築時，自動跳過不誤燒活動儲備火晶；一般 1~30 級純生肉／木材／煤／鐵升級則自動按優先序啟動升級。
"""

from __future__ import annotations

import time
from typing import Optional, Tuple

from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation, StepOutcome
from .base import TaskModule


class UpgradeBuildingsTask(TaskModule):
    task_key = "upgrade_buildings"
    category = "loop"
    display_name = "依優先序升級建築"
    max_steps_per_run = 14

    _BUILDING_NAME_MAP = {
        "furnace": "大熔炉",
        "embassy": "大使馆",
        "infantry_camp": "盾兵营",
        "research_center": "科研所",
        "marksman_camp": "射手营",
        "lancer_camp": "矛兵营",
        "command_center": "指挥部",
        "infirmary": "军医所",
    }

    def on_start(self, fsm: GameStateMachine) -> None:
        raw_prio = self.config.get("building_priority") or [
            "furnace",
            "embassy",
            "infantry_camp",
            "research_center",
            "marksman_camp",
            "lancer_camp",
            "command_center",
            "infirmary",
        ]
        self.priority_list: list[str] = [str(x) for x in raw_prio]
        self.protect_fire_crystals: bool = bool(self.task_cfg.get("protect_fire_crystals", True))
        self.fc_whitelist: set[str] = {
            str(x) for x in (self.task_cfg.get("fire_crystal_whitelist") or ["furnace"])
        }
        self._jumped_to_building = False
        self._furnace_panel_taps = 0
        self._summary_note = ""
        self._finished = False

    def _inspect_sidebar_build_queues(self, frame) -> Tuple[Optional[int], list[str]]:
        """檢查 left_sidebar 頂部「建築佇列」是否有「空閒中」佇列，回傳 (idle_btn_y, 佇列文字摘要)。"""
        assert self.fsm is not None
        boxes = self.fsm.ocr.detect_boxes_in_roi(frame, (20, 300, 380, 210))
        norm_boxes = [(self.fsm.ocr.normalize_zh(b.text), b.text, b.center) for b in boxes]

        notes: list[str] = [raw for _, raw, _ in norm_boxes]
        for ntxt, _, (_, cy) in norm_boxes:
            if "空闲" in ntxt and cy <= 495:
                # 「空閒中」位於該佇列下半行，右側跳轉鈕中心約在 cy - 12
                return max(340, cy - 12), notes
        return None, notes

    def _match_building_key(self, raw_title: str) -> str:
        assert self.fsm is not None
        nt = self.fsm.ocr.normalize_zh(raw_title)
        for b_key, zh_name in self._BUILDING_NAME_MAP.items():
            if self.fsm.ocr.normalize_zh(zh_name) in nt:
                return b_key
        return "other"

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        scr = obs.screen_id
        frame = obs.snapshot.frame

        if scr == "main_city":
            if self._finished:
                return ActionPlan(
                    kind="done",
                    reason=self._summary_note or "建築佇列巡檢完成",
                )

            if self._jumped_to_building:
                self._jumped_to_building = False
                # 僅在真正匹配到建築下方圓環「升級」按鈕模板時才點擊，徹底移除過去盲點 (360, 895) 造成的 311 次無效點擊！
                m_upg = self.fsm.matcher.match_one(frame, "btn_building_upgrade")
                if m_upg.matched:
                    return ActionPlan(
                        kind="tap_template",
                        template_id="btn_building_upgrade",
                        expected_screen="building_upgrade_screen",
                        reason="點擊建築圓環「升級」開啟升級預覽面板",
                    )
                self._finished = True
                return ActionPlan(
                    kind="done",
                    reason="跳轉建築後未見升級圓環按鈕（可能已在升級或被遮擋），直接略過不盲點中央",
                )

            # 若剛才已確認空閒佇列目標需消耗受保護火晶（冷卻記憶中），或側欄快取已知雙佇列皆滿，0 點擊直接跳過
            if time.time() < self.fsm.city_cache.upgrade_hold_until:
                self._finished = True
                return ActionPlan(
                    kind="done",
                    reason=f"建築火晶保護記憶生效中（{self.fsm.city_cache.upgrade_hold_reason}），免重複開面板",
                )
            if self.fsm.city_cache.sidebar_is_fresh(max_age_sec=90.0) and self.fsm.city_cache.building_idle_y is None:
                self._finished = True
                return ActionPlan(kind="done", reason="快取確認兩條建築佇列皆在升級倒數中，零點擊秒跳過")

            # v6.49 補齊暴風雪防霜備援：主城確認時若左側抽屜耳遭雪霜遮擋，比照 collect_resources／snowfield_travel 直點 (17,545)
            m_open = self.fsm.matcher.match_one(frame, "btn_left_sidebar_open")
            if m_open.matched:
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_left_sidebar_open",
                    expected_screen="left_sidebar",
                    verify_roi=(0, 260, 460, 620),
                    poll_timeout_sec=2.6,
                    reason="展開左側總覽面板檢查建築升級佇列（依熔爐優先序）",
                    check_blacklist=False,
                )
            return ActionPlan(
                kind="tap_xy",
                target_xy=(17, 545),
                expected_screen="left_sidebar",
                verify_roi=(0, 260, 460, 620),
                poll_timeout_sec=2.6,
                reason="[v6.49 暴風雪防霜備援] 主城左側抽屜耳遭雪霜遮擋，直點 (17,545) 展開左側總覽面板檢查建築佇列",
                check_blacklist=False,
            )

        if scr == "left_sidebar":
            idle_btn_y, notes = self._inspect_sidebar_build_queues(frame)
            if idle_btn_y is None:
                self._summary_note = f"建築佇列皆在升級倒數中 ({' / '.join(notes[:5])})"
                self._finished = True
                return ActionPlan(
                    kind="back",
                    expected_screen="main_city",
                    reason=self._summary_note,
                    check_blacklist=False,
                )

            self._jumped_to_building = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(405, idle_btn_y),
                verify_roi=(20, 290, 440, 580),
                poll_timeout_sec=2.4,
                blacklist_roi=(370, idle_btn_y - 28, 70, 56),
                reason="偵測到空閒建築佇列，點擊跳轉至建議升級建築（v6.49 鎖定側欄收合框防雙擊誤開民居）",
            )

        if scr == "furnace_control_panel":
            # v6.25+v6.66 修復：若已完成升級或已設火晶保護冷卻，點上方雪地返主城並延至 2.8s 等鏡頭拉遠完成
            if self._finished:
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 260),
                    expected_screen="main_city",
                    poll_timeout_sec=2.8,
                    reason="建築巡檢與火晶保護判定已完成，點上方雪地 (360,260) 關閉大熔爐控制浮層返回主城（v6.66 延至 2.8s）",
                    check_blacklist=False,
                )
            # P0-5 / v6.40 修復：先用單行 OCR 確認 (595,705) 確實為「升級」鈕（而非「詳情／滿級」），避免 6 次誤開 building_survivor_popup！
            if self._furnace_panel_taps < 1:
                self._furnace_panel_taps += 1
                lbl_txt = self.fsm.ocr.normalize_zh(
                    self.fsm.ocr.read_roi_text(frame, (530, 725, 130, 52), single_line=True, allow_det_fallback=True).text
                )
                if "详情" in lbl_txt or "满级" in lbl_txt or "家具" in lbl_txt:
                    self._summary_note = f"建築控制浮層右側為「{lbl_txt}」非可升級按鈕（設 20 分鐘冷卻免重複空轉）"
                    self.fsm.city_cache.upgrade_hold_until = time.time() + 1200.0
                    self.fsm.city_cache.upgrade_hold_reason = self._summary_note
                    self._finished = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(360, 260),
                        expected_screen="main_city",
                        poll_timeout_sec=2.8,
                        reason=self._summary_note,
                        check_blacklist=False,
                    )
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(595, 705),
                    expected_screen="building_upgrade_screen",
                    poll_timeout_sec=2.8,
                    reason="於大熔爐控制浮層點擊「升級」(595,705) 開啟建築升級預覽面板檢查條件與火晶保護（v6.66 延至 2.8s）",
                    check_blacklist=False,
                )
            self._summary_note = "大熔爐控制浮層無法開啟升級預覽（可能已在升級或已滿級，設 20 分鐘冷卻），點上方雪地安全返回主城"
            self.fsm.city_cache.upgrade_hold_until = time.time() + 1200.0
            self.fsm.city_cache.upgrade_hold_reason = self._summary_note
            self._finished = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(360, 260),
                expected_screen="main_city",
                poll_timeout_sec=2.8,
                reason=f"{self._summary_note}（v6.66 延至 2.8s）",
                check_blacklist=False,
            )

        if scr == "building_upgrade_screen":
            is_fc_half_sheet = self.fsm.matcher.match_one(frame, "anchor_fc_upgrade_return").matched
            exit_plan_kw = (
                {"kind": "tap_xy", "target_xy": (608, 505), "verify_roi": (20, 480, 680, 760), "poll_timeout_sec": 3.0}
                if is_fc_half_sheet
                else {"kind": "back", "expected_screen": "main_city", "poll_timeout_sec": 2.8}
            )
            title_roi = (18, 482, 260, 52) if is_fc_half_sheet else (210, 80, 300, 62)
            title_res = self.fsm.ocr.read_roi_text(frame, title_roi, single_line=True)
            b_key = self._match_building_key(title_res.text)
            prio_rank = (
                self.priority_list.index(b_key) + 1
                if b_key in self.priority_list
                else len(self.priority_list) + 1
            )

            # 檢查「需要條件」區塊是否涉及高階稀有「火晶」消耗
            req_roi = (30, 880, 620, 220) if is_fc_half_sheet else (60, 660, 560, 220)
            req_res = self.fsm.ocr.read_roi_text(frame, req_roi, single_line=False)
            norm_req = self.fsm.ocr.normalize_zh(req_res.text)
            uses_fire_crystal = is_fc_half_sheet or ("火晶" in norm_req)

            if uses_fire_crystal and self.protect_fire_crystals and (b_key not in self.fc_whitelist):
                self._summary_note = (
                    f"空閒佇列目標為「{title_res.text or b_key}」（優先序 #{prio_rank}），"
                    "偵測到升級需消耗火晶／精煉火晶，依保護策略保留火晶給大熔爐與活動"
                )
                self.fsm.city_cache.upgrade_hold_until = time.time() + 1800.0
                self.fsm.city_cache.upgrade_hold_reason = self._summary_note
                self._finished = True
                return ActionPlan(
                    **exit_plan_kw,
                    reason=self._summary_note,
                    check_blacklist=False,
                )

            # 檢查右側藍色「升級」鈕（一般頁 y=1076..1172；火晶大熔爐頁 y=1162..1254），嚴禁觸碰左側「立即完成（鑽石）」
            from ..vision.fast_features import fast_color_excess_ratio

            right_roi = (368, 1162, 325, 92) if is_fc_half_sheet else (375, 1076, 295, 96)
            crop, _ = self.fsm.ocr.crop_roi(frame, right_roi)
            blue_ratio = fast_color_excess_ratio(crop, 0, 2, 25, 150)
            btn_ocr = self.fsm.ocr.read_roi_text(frame, right_roi, single_line=False)
            norm_btn = self.fsm.ocr.normalize_zh(btn_ocr.text)
            blocked, _ = self.fsm.ocr.check_text_blacklisted(btn_ocr.text)

            if blue_ratio >= 0.22 and not blocked and ("升级" in norm_btn) and ("立即" not in norm_btn):
                self._summary_note = f"已啟動「{title_res.text or b_key}」（優先序 #{prio_rank}）正常資源升級"
                self._finished = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(right_roi[0] + right_roi[2] // 2, right_roi[1] + right_roi[3] // 2),
                    expected_screen="main_city",
                    blacklist_roi=right_roi,
                    reason=self._summary_note,
                )

            self._summary_note = f"「{title_res.text or b_key}」前置條件或火晶尚未滿足（設定 30 分鐘冷卻免重複空轉），安全關閉面板"
            self.fsm.city_cache.upgrade_hold_until = time.time() + 1800.0
            self.fsm.city_cache.upgrade_hold_reason = self._summary_note
            self._finished = True
            return ActionPlan(
                **exit_plan_kw,
                reason=self._summary_note,
                check_blacklist=False,
            )

        self._finished = True
        return ActionPlan(kind="back", reason=f"升級建築任務於畫面 ({scr}) 安全返回", check_blacklist=False)
