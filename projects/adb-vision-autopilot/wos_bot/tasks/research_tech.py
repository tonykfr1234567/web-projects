"""循環任務模組：研究科技（research_tech.py）。

對應規格【一、4 循環：研究科技】與 `strategy.md`（發展類優先：growth -> territory -> battle）：
1. 由主城開啟左側佇列總覽面板（left_sidebar），以局部 OCR 檢查「科技研究」列狀態。
2. 若顯示倒數計時（例如 `16:19:46`），代表科研所忙碌中，記錄剩餘時間後直接收合面板完成任務。
3. 若顯示「已完成」或「空閒中」，點擊右側跳轉鈕前往科研所，開啟「研究」面板並選擇可用節點啟動正常資源研究（嚴禁點擊左側「立即研究／鑽石」）。
"""

from __future__ import annotations

import time
from typing import Optional, Tuple

from ..city_cache import parse_countdown_seconds
from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation, StepOutcome
from .base import TaskModule


class ResearchTechTask(TaskModule):
    task_key = "research_tech"
    category = "loop"
    display_name = "研究科技"
    max_steps_per_run = 14
    allow_decide_on_unknown = True

    def on_start(self, fsm: GameStateMachine) -> None:
        self._jumped_to_lab = False
        self._center_taps = 0
        self._tapped_tech_node = False
        self._tree_tab_idx = 0
        self._tree_scrolls = 0
        self._busy_timer_str = ""
        self._finished = False

    def on_step_outcome(self, outcome: StepOutcome) -> None:
        if outcome.screen_after != "main_city":
            self._jumped_to_lab = False
            self._center_taps = 0

    def _inspect_sidebar_research(self, frame) -> Tuple[str, Optional[int], str]:
        """檢查 left_sidebar 內「科技研究」主佇列狀態：回傳 ('busy'|'ready'|'not_found', btn_y, detail)。"""
        assert self.fsm is not None
        boxes = self.fsm.ocr.detect_boxes_in_roi(frame, (20, 620, 380, 260))
        norm_boxes = [(self.fsm.ocr.normalize_zh(b.text), b.text, b.center) for b in boxes]

        header_y: Optional[int] = None
        for ntxt, _, (_, cy) in norm_boxes:
            if "科技研究" in ntxt:
                header_y = cy
                break

        if header_y is None:
            return "not_found", None, ""

        # 主科研所列緊鄰「科技研究」標題正下方 (dy = +25 ~ +90；其再下方為戰爭學院)
        row_texts: list[Tuple[str, str, int]] = []
        for ntxt, raw_txt, (_, cy) in norm_boxes:
            if 22 <= (cy - header_y) <= 92:
                row_texts.append((ntxt, raw_txt, cy))

        joined_norm = " ".join(x[0] for x in row_texts)
        joined_raw = " ".join(x[1] for x in row_texts)
        btn_y = header_y + 54

        if "已完成" in joined_norm or "空闲" in joined_norm:
            return "ready", btn_y, joined_raw
        if ":" in joined_norm or "天" in joined_norm:
            return "busy", btn_y, joined_raw
        return "not_found", None, joined_raw

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        scr = obs.screen_id
        frame = obs.snapshot.frame

        if scr == "main_city":
            if self._finished:
                msg = (
                    f"科研所正在研究佇列中（{self._busy_timer_str}）"
                    if self._busy_timer_str
                    else "已完成科技研究佇列檢查與啟動"
                )
                return ActionPlan(kind="done", reason=msg)

            if self._jumped_to_lab:
                # 先在科研所建築圓環區域搜尋「研究」入口文字；若尚未展開圓環則點擊中央建築收領完成泡泡並展開圓環
                ring_boxes = self.fsm.ocr.detect_boxes_in_roi(frame, (120, 620, 480, 380))
                for b in ring_boxes:
                    nt = self.fsm.ocr.normalize_zh(b.text)
                    blocked, _ = self.fsm.ocr.check_text_blacklisted(b.text)
                    if not blocked and nt == "研究":
                        self._jumped_to_lab = False
                        return ActionPlan(
                            kind="tap_xy",
                            target_xy=b.center,
                            verify_roi=(80, 120, 560, 960),
                            blacklist_roi=b.bbox,
                            reason="點擊科研所圓環「研究」入口開啟科技樹",
                        )

                if self._center_taps < 2:
                    self._center_taps += 1
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(360, 540),
                        verify_roi=(140, 420, 440, 480),
                        blacklist_roi=(300, 480, 120, 120),
                        reason="點擊畫面中央科研所領取完成科技並展開建築圓環",
                    )

                self._jumped_to_lab = False
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(485, 875),
                    verify_roi=(80, 120, 560, 960),
                    blacklist_roi=(425, 820, 120, 120),
                    reason="點擊科研所圓環右側「研究」入口座標",
                )

            # 若快取已知科研所正在研究倒數計時中，0 點擊秒跳過（不重複開側欄！）
            tech_busy, tech_rem = self.fsm.city_cache.research_is_busy()
            if tech_busy:
                self._finished = True
                return ActionPlan(
                    kind="done",
                    reason=f"科研所研究倒數計時中（{self.fsm.city_cache.research_label}，剩餘 {tech_rem // 3600}時{(tech_rem % 3600) // 60}分），零點擊秒跳過",
                )

            return ActionPlan(
                kind="tap_template",
                template_id="btn_left_sidebar_open",
                expected_screen="left_sidebar",
                reason="開啟左側佇列總覽檢查「科技研究」狀態",
            )

        if scr == "left_sidebar":
            state, btn_y, detail = self._inspect_sidebar_research(frame)
            if state == "busy":
                self._busy_timer_str = detail
                # v6.10：將實測讀出的科技倒數秒數回寫至 city_cache，後續輪次 0 點擊 0.01ms 秒跳過（不再每輪重開左側欄）
                sec = parse_countdown_seconds(detail)
                if sec is not None and sec > 10:
                    self.fsm.city_cache.research_busy_until = time.time() + sec
                    self.fsm.city_cache.research_label = detail
                self._finished = True
                return ActionPlan(
                    kind="back",
                    expected_screen="main_city",
                    reason=f"科研所忙碌中 ({detail})，收合左側面板",
                    check_blacklist=False,
                )
            if state == "ready" and btn_y is not None:
                self._jumped_to_lab = True
                self._center_taps = 0
                self._tapped_tech_node = False
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(405, btn_y),
                    expected_screen="main_city",
                    blacklist_roi=(370, btn_y - 28, 70, 56),
                    reason=f"偵測到科研所可操作 ({detail})，跳轉前往科研所",
                )

            self._finished = True
            return ActionPlan(
                kind="back",
                expected_screen="main_city",
                reason="科技研究列無空閒提示，安全收合側欄",
                check_blacklist=False,
            )

        # P0-5 修復：已正式建檔 research_tree_screen，支援在「发展 / 经济 / 战斗」三分頁捲動尋找未滿級 (X/Y, X<Y) 節點！
        if scr == "research_tree_screen":
            if self._finished:
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(46, 44),
                    expected_screen="main_city",
                    poll_timeout_sec=1.8,
                    reason="科技研究巡檢完成，點擊左上返回箭頭 (46,44) 回主城",
                    check_blacklist=False,
                )
            if not self._tapped_tech_node:
                tree_boxes = self.fsm.ocr.detect_boxes_in_roi(frame, (60, 220, 600, 960))
                best_xy: Optional[Tuple[int, int]] = None
                best_bbox = None
                for b in tree_boxes:
                    nt = self.fsm.ocr.normalize_zh(b.text)
                    blocked, _ = self.fsm.ocr.check_text_blacklisted(b.text)
                    if blocked:
                        continue
                    if "已完成" in nt or "推荐" in nt:
                        best_xy = (b.center[0], max(240, b.center[1] - 28))
                        best_bbox = b.bbox
                        break
                    if "/" in nt and best_xy is None:
                        parts = nt.split("/")
                        if len(parts) == 2 and parts[0].isdigit() and parts[1].isdigit() and int(parts[0]) < int(parts[1]):
                            best_xy = (b.center[0], max(240, b.center[1] - 36))
                            best_bbox = b.bbox
                if best_xy is not None:
                    self._tapped_tech_node = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=best_xy,
                        verify_roi=(100, 300, 520, 780),
                        blacklist_roi=best_bbox,
                        reason="於科技研究樹點選未滿級可研究節點開啟詳情彈窗",
                    )
                if self._tree_scrolls < 2:
                    self._tree_scrolls += 1
                    return ActionPlan(
                        kind="swipe",
                        swipe_coords=(360, 960, 360, 380, 420),
                        verify_roi=(60, 220, 600, 940),
                        reason=f"目前視野科技皆已滿級，向下捲動搜尋未滿級科技 ({self._tree_scrolls}/2)",
                        check_blacklist=False,
                    )
                # 依序切換至「经济 (360,115)」與「战斗 (585,115)」分頁繼續找可研究項目
                tab_targets = ((360, 115, "經濟"), (585, 115, "戰鬥"))
                if self._tree_tab_idx < len(tab_targets):
                    tx, ty, tname = tab_targets[self._tree_tab_idx]
                    self._tree_tab_idx += 1
                    self._tree_scrolls = 0
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(tx, ty),
                        verify_roi=(40, 180, 640, 960),
                        poll_timeout_sec=1.2,
                        reason=f"目前科技分頁無可研究節點，切換至「{tname}」分頁繼續巡檢",
                        check_blacklist=False,
                    )
            self._finished = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(46, 44),
                expected_screen="main_city",
                poll_timeout_sec=1.8,
                reason="科技研究三分頁皆巡檢完畢，點左上返回 (46,44) 回主城",
                check_blacklist=False,
            )

        # 若已進入科技節點詳情彈窗：先尋找右側藍色資源「研究」按鈕（嚴格排除左側黃色「立即研究／鑽石」）
        btn_boxes = self.fsm.ocr.detect_boxes_in_roi(frame, (320, 720, 370, 460))
        for b in btn_boxes:
            nt = self.fsm.ocr.normalize_zh(b.text)
            blocked, _ = self.fsm.ocr.check_text_blacklisted(b.text)
            if not blocked and ("加速" not in nt) and nt == "研究":
                crop, _ = self.fsm.ocr.crop_roi(frame, b.bbox)
                if crop.size > 0:
                    from ..vision.fast_features import fast_color_excess_ratio

                    blue_ratio = fast_color_excess_ratio(crop, 0, 2, 20, 135)
                else:
                    blue_ratio = 0.0
                if blue_ratio >= 0.12:
                    self._finished = True
                    self.fsm.city_cache.sidebar_scanned_at = 0.0
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=b.center,
                        verify_roi=(120, 300, 480, 720),
                        blacklist_roi=b.bbox,
                        reason="點擊右側藍色正常資源「研究」按鈕，啟動科技研究",
                    )

        # 若尚在科技樹總覽畫面且尚未點選節點，優先點選「推薦／已完成」或未滿級可研究節點開啟詳情視窗
        if not self._tapped_tech_node:
            tree_boxes = self.fsm.ocr.detect_boxes_in_roi(frame, (60, 260, 600, 760))
            best_xy: Optional[Tuple[int, int]] = None
            best_bbox = None
            for b in tree_boxes:
                nt = self.fsm.ocr.normalize_zh(b.text)
                blocked, _ = self.fsm.ocr.check_text_blacklisted(b.text)
                if blocked:
                    continue
                if "已完成" in nt or "推荐" in nt:
                    best_xy = (b.center[0], max(280, b.center[1] - 28))
                    best_bbox = b.bbox
                    break
                if "/" in nt and best_xy is None:
                    parts = nt.split("/")
                    if len(parts) == 2 and parts[0].isdigit() and parts[1].isdigit() and int(parts[0]) < int(parts[1]):
                        best_xy = (b.center[0], max(280, b.center[1] - 36))
                        best_bbox = b.bbox
            if best_xy is not None:
                self._tapped_tech_node = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=best_xy,
                    verify_roi=(100, 300, 520, 780),
                    blacklist_roi=best_bbox,
                    reason="於科技樹點選可研究科技節點開啟詳情面板",
                )

        self._finished = True
        return ActionPlan(kind="back", reason=f"科技研究檢查完畢 ({scr})，安全返回主城", check_blacklist=False)
