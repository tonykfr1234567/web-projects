"""循環任務模組：訓練士兵（train_troops.py）。

對應規格【一、4 循環：訓練士兵】與 `config.yaml` `camp_priority`（預設：盾兵 -> 射手 -> 矛兵）：
1. 由主城展開左側佇列總覽面板（left_sidebar），透過局部 OCR 讀取「部隊訓練」區塊下「盾兵／矛兵／射手」三座兵營狀態。
2. 若有「已完成」兵營，優先點擊右側綠色勾勾（x=405）跳轉收兵。
3. 若有「空閒中」兵營，依 `camp_priority` 順序點擊跳轉進入「訓練」面板（troop_train_screen）。
4. 在訓練面板嚴格只點右側藍色資源「訓練」按鈕（x=530, y=1118），雙重攔截左側黃色「立即完成（鑽石）」按鈕！
"""

from __future__ import annotations

from typing import Optional, Tuple

from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation, StepOutcome
from .base import TaskModule


class TrainTroopsTask(TaskModule):
    task_key = "train_troops"
    category = "loop"
    display_name = "訓練士兵"
    max_steps_per_run = 24
    allow_decide_on_unknown = True

    _CAMP_LABELS = {
        "infantry": "盾兵",
        "marksman": "射手",
        "lancer": "矛兵",
    }
    _CAMP_TAB_XY = {
        "infantry": (134, 1245),
        "lancer": (360, 1245),
        "marksman": (585, 1245),
    }

    def on_start(self, fsm: GameStateMachine) -> None:
        raw_prio = self.task_cfg.get("camp_priority") or ["infantry", "marksman", "lancer"]
        self._camp_priority = [str(c) for c in raw_prio if str(c) in self._CAMP_LABELS]
        if not self._camp_priority:
            self._camp_priority = ["infantry", "marksman", "lancer"]
        self._pending_train_camps: list[str] = []
        self._jumped_to_camp = False
        self._center_taps = 0
        self._trained_count = 0
        self._collected_count = 0
        self._sidebar_visits = 0
        self._finished = False

    def on_step_outcome(self, outcome: StepOutcome) -> None:
        if outcome.screen_after != "main_city":
            self._jumped_to_camp = False
            self._center_taps = 0

    def _scan_sidebar_camps(
        self, frame
    ) -> Tuple[Optional[Tuple[str, int]], list[Tuple[str, int]]]:
        """掃描 left_sidebar 內的盾兵／矛兵／射手狀態，回傳 (依優先序首個已完成兵營, 空閒中兵營清單)。"""
        assert self.fsm is not None
        boxes = self.fsm.ocr.detect_boxes_in_roi(frame, (30, 460, 350, 320))
        norm_boxes = [(self.fsm.ocr.normalize_zh(b.text), b.center) for b in boxes]

        completed_map: dict[str, int] = {}
        idle_map: dict[str, int] = {}

        for camp_key, zh_label in self._CAMP_LABELS.items():
            norm_label = self.fsm.ocr.normalize_zh(zh_label)
            label_y: Optional[int] = None
            for txt, (_, cy) in norm_boxes:
                if txt == norm_label or (norm_label in txt and len(txt) <= 4):
                    label_y = cy
                    break
            if label_y is None:
                continue

            # 尋找該兵營名稱正下方 (dy = +12 ~ +52) 的狀態文字
            status_txt = ""
            for txt, (_, cy) in norm_boxes:
                if 12 <= (cy - label_y) <= 52:
                    status_txt = txt
                    break

            btn_y = label_y + 16
            if "已完成" in status_txt:
                completed_map[camp_key] = btn_y
            elif "空闲" in status_txt:
                idle_map[camp_key] = btn_y

        ordered_completed = [(ck, completed_map[ck]) for ck in self._camp_priority if ck in completed_map]
        completed_target = ordered_completed[0] if ordered_completed else None
        ordered_idle = [(ck, idle_map[ck]) for ck in self._camp_priority if ck in idle_map]
        return completed_target, ordered_idle

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        scr = obs.screen_id
        frame = obs.snapshot.frame

        if scr == "main_city":
            if self._finished:
                return ActionPlan(
                    kind="done",
                    reason=f"士兵訓練巡檢完成（收兵 {self._collected_count} 營、新開訓練 {self._trained_count} 營）",
                )

            # 若剛從 left_sidebar 跳轉到目標兵營：先檢查下方圓環是否已展開「訓練」，否則點擊畫面中央兵營 (360, 540) 收取已完成士兵氣泡並展開圓環
            if self._jumped_to_camp:
                ring_boxes = self.fsm.ocr.detect_boxes_in_roi(frame, (170, 780, 400, 185))
                train_btn_xy: Optional[Tuple[int, int]] = None
                has_ring = False
                for b in ring_boxes:
                    nt = self.fsm.ocr.normalize_zh(b.text)
                    if "训" in nt:
                        train_btn_xy = b.center
                        has_ring = True
                        break
                    if any(k in nt for k in ("升", "详", "加速")):
                        has_ring = True

                if train_btn_xy is not None or has_ring or self._center_taps >= 2:
                    self._jumped_to_camp = False
                    self._center_taps = 0
                    xy = train_btn_xy or (485, 875)
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=xy,
                        expected_screen="troop_train_screen",
                        poll_timeout_sec=3.0,
                        blacklist_roi=(xy[0] - 60, xy[1] - 55, 120, 110),
                        reason="點擊兵營圓環右側「訓練」按鈕進入訓練面板（v6.68 延至 3.0s 消除進頁假逾時）",
                    )

                self._center_taps += 1
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 540),
                    verify_roi=(170, 420, 380, 545),
                    blacklist_roi=(280, 480, 160, 120),
                    reason=f"點擊畫面中央兵營收取已完成士兵氣泡並展開操作圓環 ({self._center_taps}/2)",
                )

            if self._sidebar_visits >= 4:
                self._finished = True
                return ActionPlan(
                    kind="done",
                    reason=f"士兵訓練多輪巡檢完成（收兵 {self._collected_count} 營、新開訓練 {self._trained_count} 營）",
                )

            # 若快取已知盾兵／矛兵／射手三營皆在訓練倒數計時中，0 點擊直接結束（不重複開關側欄！）
            all_busy, min_rem = self.fsm.city_cache.all_camps_busy()
            if all_busy and self._sidebar_visits == 0:
                self._finished = True
                return ActionPlan(
                    kind="done",
                    reason=f"三座兵營皆在訓練倒數計時中（最快 {min_rem // 3600}時{(min_rem % 3600) // 60}分 後完成），零點擊秒跳過",
                )

            return ActionPlan(
                kind="tap_template",
                template_id="btn_left_sidebar_open",
                expected_screen="left_sidebar",
                poll_timeout_sec=2.6,
                reason="展開主城左側佇列面板檢查三座兵營狀態（v6.60 延至 2.6s 消除展開假逾時）",
            )

        if scr == "left_sidebar":
            self._sidebar_visits += 1
            completed, ordered_idle = self._scan_sidebar_camps(frame)

            # 1) 優先點擊「已完成」綠色勾勾跳轉收兵（收完後直接展開圓環進入訓練）
            if completed is not None and self._collected_count < 3:
                camp_key, btn_y = completed
                self._collected_count += 1
                self._pending_train_camps = [ck for ck, _ in ordered_idle if ck != camp_key]
                self._jumped_to_camp = True
                self._center_taps = 0
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(405, btn_y),
                    expected_screen="main_city",
                    poll_timeout_sec=3.0,
                    blacklist_roi=(370, btn_y - 28, 70, 56),
                    reason=f"「{self._CAMP_LABELS[camp_key]}」訓練已完成，點擊右側綠色勾勾跳轉收兵並續訓（v6.68 延至 3.0s）",
                )

            # 2) 若有「空閒中」兵營，記錄全部待訓練兵營並跳轉進入第一座
            if ordered_idle and self._trained_count < 3:
                self._pending_train_camps = [ck for ck, _ in ordered_idle[1:]]
                first_camp, btn_y = ordered_idle[0]
                self._jumped_to_camp = True
                self._center_taps = 0
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(405, btn_y),
                    expected_screen="main_city",
                    poll_timeout_sec=3.0,
                    blacklist_roi=(370, btn_y - 28, 70, 56),
                    reason=f"「{self._CAMP_LABELS[first_camp]}」目前空閒中，跳轉開啟訓練面板（v6.68 延至 3.0s）",
                )

            # 三座兵營皆正在倒數訓練中，無須操作，改用模板收合側欄（v6.60 杜絕側欄按 BACK 觸發退出彈窗與 6x 收合假逾時）
            self._finished = True
            return ActionPlan(
                kind="tap_template",
                template_id="btn_left_sidebar_close",
                expected_screen="main_city",
                poll_timeout_sec=2.8,
                reason="三座兵營皆已在訓練佇列中，點擊收合箭頭返回主城（v6.60 對齊 2.8s 防 BACK 彈退出窗）",
                check_blacklist=False,
            )

        if scr == "troop_train_screen":
            from ..vision.fast_features import fast_color_excess_ratio

            # 檢查右側按鈕 (392, 1072, 290, 90) 是否為藍色正常訓練鈕（若正在訓練中會變成加速鈕，絕不可點）
            right_roi = (392, 1072, 290, 90)
            crop, _ = self.fsm.ocr.crop_roi(frame, right_roi)
            blue_ratio = fast_color_excess_ratio(crop, 0, 2, 25, 150)
            ocr_res = self.fsm.ocr.read_roi_text(frame, right_roi, single_line=False)
            norm_txt = self.fsm.ocr.normalize_zh(ocr_res.text)
            blocked, _ = self.fsm.ocr.check_text_blacklisted(ocr_res.text)

            if blue_ratio >= 0.15 and not blocked and ("加速" not in norm_txt) and ("训" in norm_txt or ":" in norm_txt):
                self._trained_count += 1
                self.fsm.city_cache.sidebar_scanned_at = 0.0
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(535, 1118),
                    verify_roi=(360, 1050, 330, 130),
                    poll_timeout_sec=2.8,
                    blacklist_roi=right_roi,
                    reason=f"點擊右側藍色正常「訓練」按鈕 (OCR='{ocr_res.text}')，嚴格避開左側立即完成（v6.68 延至 2.8s）",
                )

            # 若尚有其他已確認為「空閒中」之兵營，利用訓練畫面底部分頁直接切換
            if self._pending_train_camps:
                next_camp = self._pending_train_camps.pop(0)
                tab_xy = self._CAMP_TAB_XY[next_camp]
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=tab_xy,
                    verify_roi=(120, 10, 480, 90),
                    poll_timeout_sec=2.2,
                    blacklist_roi=(tab_xy[0] - 90, tab_xy[1] - 32, 180, 64),
                    reason=f"於訓練面板底部切換至「{self._CAMP_LABELS[next_camp]}營」分頁",
                )

            # 返回主城再由 left_sidebar 確認是否還有其他「已完成」兵營待收兵續訓（v6.68 改點左上「←」(44,36) 3.2s 杜絕 BACK 逾時）
            return ActionPlan(
                kind="tap_xy",
                target_xy=(44, 36),
                expected_screen="main_city",
                poll_timeout_sec=3.2,
                reason="目前兵營已排入訓練佇列，點左上「←」(44,36) 返回主城巡檢其餘兵營（v6.68 延至 3.2s 杜絕 BACK 逾時）",
                check_blacklist=False,
            )

        return ActionPlan(kind="back", poll_timeout_sec=2.4, reason=f"訓練士兵任務於非預期畫面 ({scr}) 安全返回", check_blacklist=False)
