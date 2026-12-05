"""每日任務模組：領取信件附件獎勵（claim_mail.py）。

對應規格【一、4 每日：領信件】：
1. 由主城點擊右側信封圖示（btn_mail）進入「郵件」畫面（mail_screen）。
2. 依序巡檢「系統」、「聯盟」、「報告」分頁，點擊右下角「一鍵已讀&領取」（btn_mail_claim_all）。
3. 嚴禁點擊左下角「刪除所有已讀」，避免誤刪重要戰報或聯盟公告信件。
4. 領取完畢後安全返回主城。
"""

from __future__ import annotations

from typing import Optional, Tuple

import cv2
import numpy as np

from ..city_cache import has_red_badge
from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation, StepOutcome
from .base import TaskModule


class ClaimMailTask(TaskModule):
    task_key = "claim_mail"
    category = "daily"
    display_name = "領取信件附件"
    max_steps_per_run = 14

    # 郵件頂部 4 個可領取分頁精準座標與右上紅點檢查區（720x1280）：戰爭 / 聯盟 / 系統 / 報告
    _MAIL_TABS: list[Tuple[str, Tuple[int, int], Tuple[int, int, int, int]]] = [
        ("戰爭", (85, 96), (112, 62, 46, 36)),
        ("聯盟", (222, 96), (248, 62, 46, 36)),
        ("系統", (360, 96), (386, 62, 46, 36)),
        ("報告", (497, 96), (524, 62, 46, 36)),
    ]

    def on_start(self, fsm: GameStateMachine) -> None:
        self._entered_mail = False
        self._claimed_tabs: set[int] = set()
        self._finished_claiming = False

    def on_step_outcome(self, outcome: StepOutcome) -> None:
        if outcome.screen_after == "mail_screen":
            self._entered_mail = True

    @classmethod
    def _detect_active_tab_idx(cls, frame: np.ndarray) -> Optional[int]:
        """ALAS ColorMatch 風格微秒級分頁狀態判別（< 0.05ms）：白底選中頁 luma≈224 vs 藍底未選中頁 luma≈134。"""
        from ..vision.fast_features import fast_gray_mean

        best_idx: Optional[int] = None
        best_luma = 0.0
        for idx, (_, (tx, ty), _) in enumerate(cls._MAIL_TABS):
            patch = frame[max(0, ty - 16) : ty + 16, max(0, tx - 38) : tx + 38]
            if patch.size == 0:
                continue
            luma = fast_gray_mean(patch)
            if luma > best_luma:
                best_luma = luma
                best_idx = idx
        return best_idx if best_luma >= 185.0 else None

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        scr = obs.screen_id
        frame = obs.snapshot.frame

        if scr == "main_city":
            if self._finished_claiming or (self._entered_mail and len(self._claimed_tabs) > 0):
                return ActionPlan(kind="done", reason="已完成信件一鍵已讀與附件領取")
            if not self._entered_mail and not has_red_badge(frame, (672, 1002, 46, 42), min_pixels=14):
                return ActionPlan(kind="done", reason="主城信封圖示無未讀紅點，零點擊秒跳過")
            return ActionPlan(
                kind="tap_template",
                template_id="btn_mail",
                expected_screen="mail_screen",
                reason="偵測到未讀信件紅點，開啟信件匣",
            )

        if scr == "mail_screen":
            self._entered_mail = True
            in_mail_list = self.fsm.matcher.match_one(frame, "btn_mail_claim_all").matched
            if not in_mail_list:
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(46, 44),
                    verify_roi=(40, 120, 640, 1120),
                    poll_timeout_sec=1.5,
                    reason="偵測到位於單封郵件內文詳情頁，點擊左上返回箭頭 (46,44) 退回信件清單",
                    check_blacklist=False,
                )

            # 1) 偵測目前實際已選中的白底分頁（遊戲會自動開啟有紅點的分頁，不再盲假設是「系統」分頁！）
            active_idx = self._detect_active_tab_idx(frame)

            # 2) 找出所有尚未處理且仍有紅點的分頁（若目前分頁本身就有紅點，最優先直接領，省下 1 次重複切頁！）
            target_idx: Optional[int] = None
            if (
                active_idx is not None
                and active_idx not in self._claimed_tabs
                and has_red_badge(frame, self._MAIL_TABS[active_idx][2], min_pixels=8)
            ):
                target_idx = active_idx
            else:
                for idx, (_, _, badge_roi) in enumerate(self._MAIL_TABS):
                    if idx in self._claimed_tabs:
                        continue
                    if has_red_badge(frame, badge_roi, min_pixels=8):
                        target_idx = idx
                        break

            # 3) 若全部可領分頁皆無紅點，點擊左上大面積返回箭頭「←」(44,36) 一步直回主城（v6.68 居中對齊＋延至 3.0s）
            if target_idx is None:
                self._finished_claiming = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(44, 36),
                    expected_screen="main_city",
                    poll_timeout_sec=3.0,
                    reason="所有紅點信件分頁已全數清完，點擊左上「←」(44,36) 一步直回主城（v6.68 延至 3.0s）",
                    check_blacklist=False,
                )

            tab_name, tab_xy, badge_roi = self._MAIL_TABS[target_idx]
            if active_idx != target_idx:
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=tab_xy,
                    verify_roi=(20, 62, 680, 70),
                    poll_timeout_sec=0.85,
                    blacklist_roi=(tab_xy[0] - 54, tab_xy[1] - 28, 108, 56),
                    reason=f"切換至有未讀紅點的「{tab_name}」信件分頁",
                )

            # 4) 已停在目標紅點分頁：點擊右下「一鍵已讀&領取」，將驗證 ROI 精準置中於實測紅章區 (y=76..110, 34x34)
            self._claimed_tabs.add(target_idx)
            tight_badge = (badge_roi[0] + 8, badge_roi[1] + 14, 34, 34)
            return ActionPlan(
                kind="tap_template",
                template_id="btn_mail_claim_all",
                verify_roi=tight_badge,
                poll_timeout_sec=2.6,
                blacklist_roi=(410, 1206, 260, 72),
                reason=f"於目前選中之「{tab_name}」分頁點擊「一鍵已讀&領取」（v6.68 延至 2.6s 防與恭喜獲得彈窗撞車）",
            )

        return ActionPlan(kind="back", reason=f"領信件任務於非預期畫面 ({scr}) 安全返回", check_blacklist=False)
