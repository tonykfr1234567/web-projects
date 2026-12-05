"""活動任務模組：萬國競技場免費挑戰（arena_free.py）。

對應規格【一、4 活動：競技場免費次數】與【七、安全】：
1. 透過「每日任務 -> 競技場前往捷徑」（不受主城鏡頭位置影響）或主城競技場入口進入「萬國競技場」（arena_screen）。
2. 點擊底部藍色「挑戰」（btn_arena_challenge）開啟「挑戰列表」（arena_challenge_popup）。
3. 使用 Tier 2 PaddleOCR 讀取「今日剩餘挑戰次數：N」ROI `(195, 940, 255, 50)`：
   - 嚴格僅在 `N > 0`（免費次數尚有剩餘）時才點擊對手右側雙劍挑戰鈕！
   - 嚴格避開次數右側藍色「+」購買次數按鈕 `(470, 966)`，當 `N <= 0` 時立即關閉列表返回主城，保證零鑽石消耗。
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from ..config_loader import PROJECT_ROOT
from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation, StepOutcome
from .base import TaskModule

_DAILY_FLAGS_PATH = PROJECT_ROOT / "logs" / "daily_flags.json"


def _load_arena_done_day() -> str:
    try:
        if _DAILY_FLAGS_PATH.exists():
            data = json.loads(_DAILY_FLAGS_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return str(data.get("arena_done_utc_day", ""))
    except Exception:
        pass
    return ""


def _save_arena_done_day(utc_day: str) -> None:
    try:
        data = {}
        if _DAILY_FLAGS_PATH.exists():
            raw = json.loads(_DAILY_FLAGS_PATH.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                data = raw
        data["arena_done_utc_day"] = str(utc_day)
        _DAILY_FLAGS_PATH.parent.mkdir(parents=True, exist_ok=True)
        _DAILY_FLAGS_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception:
        pass


class ArenaFreeTask(TaskModule):
    task_key = "arena_free"
    category = "events"
    display_name = "競技場免費挑戰"
    max_steps_per_run = 28
    allow_decide_on_unknown = True

    def on_start(self, fsm: GameStateMachine) -> None:
        self.max_challenges_per_run: int = int(self.task_cfg.get("max_challenges_per_run", 2))
        self._scroll_pages = 0
        self._tab_switch_attempts = 0
        self._claimed_top_first = False
        self._in_battle_flow = False
        self._battle_wait_ticks = 0
        self._challenges_started = 0
        self._free_left: Optional[int] = None
        self._summary_note = ""
        self._finished = False

    def on_step_outcome(self, outcome: StepOutcome) -> None:
        # v6.12：每日任務清單滑到底無變化（changed=False）時立刻早停，不再白滑撞底 3~5 次！
        if outcome.screen_before == "daily_missions_screen" and outcome.action_kind == "swipe" and not outcome.success:
            self._scroll_pages = 8

    def _read_free_attempts(self, frame) -> Optional[int]:
        assert self.fsm is not None
        res = self.fsm.ocr.read_roi_text(frame, (190, 940, 260, 52), single_line=True)
        m = re.search(r"(\d+)\s*$", res.text.strip())
        if m:
            return int(m.group(1))
        digits = re.sub(r"[^\d]", "", res.text)
        return int(digits) if digits else None

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        scr = obs.screen_id
        frame = obs.snapshot.frame

        if scr == "congrats_dismiss_popup":
            return ActionPlan(
                kind="back",
                reason="關閉任務領獎橫幅，繼續定位競技場捷徑",
                check_blacklist=False,
            )

        if scr == "main_city":
            self._in_battle_flow = False
            if self._finished:
                return ActionPlan(
                    kind="done",
                    reason=self._summary_note or f"競技場免費挑戰完成（本輪執行 {self._challenges_started} 場）",
                )
            # P1-2 + v6.34 跨重啟持久化：若當日（UTC 0:00 基準）已確認免費次數用盡或每日競技場已完成，0 點擊直接跳過（重啟不失憶！）
            today_utc = datetime.now(timezone.utc).strftime("%Y-%m-%d")
            if self.fsm.city_cache.arena_done_utc_day != today_utc and _load_arena_done_day() == today_utc:
                self.fsm.city_cache.arena_done_utc_day = today_utc
            if self.fsm.city_cache.arena_done_utc_day == today_utc:
                self._finished = True
                return ActionPlan(
                    kind="done",
                    reason=f"今日（UTC {today_utc}）競技場免費次數已用畢，零點擊秒跳過",
                )
            m_scroll = self.fsm.matcher.match_one(frame, "btn_main_missions")
            if m_scroll.matched:
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_main_missions",
                    expected_screen="daily_missions_screen",
                    reason="開啟每日任務面板以使用競技場精準導航捷徑",
                )
            return ActionPlan(
                kind="tap_xy",
                target_xy=(48, 1038),
                expected_screen="daily_missions_screen",
                blacklist_roi=(4, 998, 92, 84),
                reason="開啟左下角任務面板尋找競技場捷徑",
            )

        if scr == "daily_missions_screen":
            self._in_battle_flow = False
            if self._finished:
                return ActionPlan(
                    kind="back",
                    expected_screen="main_city",
                    poll_timeout_sec=0.9,
                    reason="競技場流程結束，關閉任務面板回主城",
                    check_blacklist=False,
                )

            # v6.34 防重複點分頁 (9x 失敗熱修)：上限 2 次且先確認標題非「每日任务」才點擊切換至右側分頁（延長至 2.0s）
            if self._tab_switch_attempts < 2:
                m_growth = self.fsm.matcher.match_one(frame, "anchor_growth_missions_title")
                if m_growth.matched:
                    hdr_txt = self.fsm.ocr.normalize_zh(
                        self.fsm.ocr.read_roi_text(frame, (240, 74, 240, 85), single_line=True, allow_det_fallback=False).text
                    )
                    if "每日" not in hdr_txt:
                        self._tab_switch_attempts += 1
                        return ActionPlan(
                            kind="tap_xy",
                            target_xy=(478, 1138),
                            verify_roi=(60, 180, 600, 860),
                            poll_timeout_sec=2.4,
                            blacklist_roi=(410, 1104, 180, 72),
                            reason="從成長任務切換至底部右側「每日任務」分頁（v6.67 同步對齊居中與內文驗收區消除切頁假失敗）",
                        )

            # 若清單頂部堆疊已完成任務（「一鍵領取」亮起），先一鍵領掉讓未完成任務浮上頂端
            if not self._claimed_top_first:
                m_claim = self.fsm.matcher.match_one(frame, "btn_daily_claim_all")
                if m_claim.matched:
                    self._claimed_top_first = True
                    return ActionPlan(
                        kind="tap_template",
                        template_id="btn_daily_claim_all",
                        verify_roi=(40, 440, 640, 530),
                        reason="先一鍵領取頂部已完成每日任務，避免擠壓競技場捷徑列",
                    )

            boxes = self.fsm.ocr.detect_boxes_in_roi(frame, (40, 440, 640, 530))
            arena_y: Optional[int] = None
            for b in boxes:
                if "竞技" in self.fsm.ocr.normalize_zh(b.text):
                    arena_y = b.center[1]
                    break

            if arena_y is not None:
                for b in boxes:
                    if "前往" in b.text and 20 <= (b.center[1] - arena_y) <= 125:
                        return ActionPlan(
                            kind="tap_xy",
                            target_xy=b.center,
                            verify_roi=(40, 200, 640, 900),
                            poll_timeout_sec=2.4,
                            blacklist_roi=b.bbox,
                            reason="點擊「進行競技場挑戰 -> 前往」直達萬國競技場（相容跨服競技場與鏡頭跳轉）",
                        )

            if self._scroll_pages < 8:
                self._scroll_pages += 1
                return ActionPlan(
                    kind="swipe",
                    swipe_coords=(360, 880, 360, 440, 480),
                    verify_roi=(40, 440, 640, 520),
                    poll_timeout_sec=2.2,
                    reason=f"向下捲動每日任務清單尋找競技場捷徑 ({self._scroll_pages}/8)",
                    check_blacklist=False,
                )

            self._summary_note = "今日競技場每日任務項目已完成（無待前往項目），記錄當日完成快取並返回主城"
            done_day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
            self.fsm.city_cache.arena_done_utc_day = done_day
            _save_arena_done_day(done_day)
            self._finished = True
            return ActionPlan(
                kind="back",
                expected_screen="main_city",
                reason=self._summary_note,
                check_blacklist=False,
            )

        if scr == "arena_screen":
            self._in_battle_flow = False
            if self._finished or self._challenges_started >= self.max_challenges_per_run:
                self._finished = True
                return ActionPlan(
                    kind="back",
                    reason=f"已完成競技場免費挑戰 ({self._challenges_started} 場)，返回主城",
                    check_blacklist=False,
                )
            m_chal = self.fsm.matcher.match_one(frame, "btn_arena_challenge")
            if m_chal.matched:
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_arena_challenge",
                    expected_screen="arena_challenge_popup",
                    reason="點擊萬國競技場底部「挑戰」開啟對手列表",
                )
            return ActionPlan(
                kind="tap_xy",
                target_xy=(360, 1215),
                expected_screen="arena_challenge_popup",
                blacklist_roi=(210, 1178, 290, 74),
                reason="點擊底部「挑戰」按鈕",
            )

        if scr == "arena_challenge_popup":
            self._in_battle_flow = False
            self._battle_wait_ticks = 0
            free_cnt = self._read_free_attempts(frame)
            self._free_left = free_cnt
            self.fsm.log.info("[arena_free] OCR 讀取今日剩餘免費挑戰次數：%s", free_cnt)

            if free_cnt is None or free_cnt <= 0 or self._challenges_started >= self.max_challenges_per_run:
                if free_cnt is not None and free_cnt <= 0:
                    done_day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
                    self.fsm.city_cache.arena_done_utc_day = done_day
                    _save_arena_done_day(done_day)
                self._summary_note = (
                    f"競技場免費挑戰執行完畢（本輪挑戰 {self._challenges_started} 場，剩餘免費次數={free_cnt}，零鑽石消耗）"
                )
                self._finished = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(666, 154),
                    expected_screen="arena_screen",
                    reason=self._summary_note,
                    check_blacklist=False,
                )

            # 挑選列表最下方（通常積分／戰力最低、勝率最高）的對手右側雙劍按鈕
            m_sword = self.fsm.matcher.match_one(frame, "btn_arena_sword")
            sword_xy = m_sword.center if m_sword.matched else (616, 745)
            self._challenges_started += 1
            self._in_battle_flow = True
            self._battle_wait_ticks = 0
            return ActionPlan(
                kind="tap_xy",
                target_xy=sword_xy,
                verify_roi=(60, 200, 600, 960),
                blacklist_roi=(sword_xy[0] - 48, sword_xy[1] - 40, 96, 80),
                reason=f"免費挑戰次數尚餘 {free_cnt} 次，點擊對手雙劍按鈕發起免費挑戰",
            )

        # 若進入競技場陣容編組、對戰過程或戰鬥結算頁：尋找「開戰／快速戰鬥／跳過／確定／點擊繼續」
        boxes = self.fsm.ocr.detect_boxes_in_roi(frame, (40, 880, 640, 390))
        for b in boxes:
            nt = self.fsm.ocr.normalize_zh(b.text)
            blocked, _ = self.fsm.ocr.check_text_blacklisted(b.text)
            if not blocked and any(k in nt for k in ("开战", "战斗", "挑战", "确定", "跳过", "继续", "屏幕", "任意")):
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=b.center,
                    verify_roi=(60, 200, 600, 980),
                    blacklist_roi=b.bbox,
                    reason=f"競技場編組／結算頁點擊「{b.text}」",
                )

        if self._in_battle_flow and self._battle_wait_ticks < 6:
            self._battle_wait_ticks += 1
            return ActionPlan(
                kind="tap_xy",
                target_xy=(640, 1210),
                verify_roi=(60, 200, 600, 960),
                blacklist_roi=(560, 1165, 145, 90),
                reason=f"競技場戰鬥進行／結算過場中，點擊右下空白／跳過區推進 ({self._battle_wait_ticks}/6)",
            )

        return ActionPlan(kind="back", reason=f"競技場流程於畫面 ({scr}) 按返回鍵收尾", check_blacklist=False)
