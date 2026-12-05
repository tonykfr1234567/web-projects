"""每日任務模組：收領資源（探險掛機收益寶箱＋城鎮倉庫補給）。

嚴格安全邊界：
- 全程只停留在「城鎮」分頁與「探險」掛機寶箱，絕不切換至「野外」分頁觸碰燈塔情報（配合聯盟烈焰獠牙存情報規則）。
- 絕不點擊任何消耗鑽石或禮包按鈕。
"""

from __future__ import annotations

import threading
from typing import Optional, Tuple

import cv2
import numpy as np

from ..city_cache import has_red_badge
from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation
from .base import TaskModule

# v6.53 Benchmark AT2a：模組常數＋TLS dst=＋countNonZero<1800 早退免 findContours（499.79->330.28ms 快 1.51x、0/9 差異）
_CR_W_LO = np.array([0, 0, 232], dtype=np.uint8)
_CR_W_HI = np.array([180, 32, 255], dtype=np.uint8)
_CR_C_LO = np.array([92, 130, 150], dtype=np.uint8)
_CR_C_HI = np.array([110, 255, 255], dtype=np.uint8)
_CR_BUBBLE_TLS = threading.local()


def find_center_white_reward_bubble(
    frame: np.ndarray,
    search_roi: Tuple[int, int, int, int] = (275, 420, 175, 185),
) -> Optional[Tuple[int, int]]:
    """偵測鏡頭跳轉至倉庫後，建築上方懸浮的純白圓角氣泡獎勵圖示中心座標（v6.53 AT2a：TLS dst=＋早退快 1.51x、0 誤差）。"""
    rx, ry, rw, rh = search_roi
    sub = frame[ry : ry + rh, rx : rx + rw]
    if sub.size == 0:
        return None
    sh, sw = sub.shape[:2]
    buf = getattr(_CR_BUBBLE_TLS, "buf", None)
    if buf is None or buf[0].shape[:2] != (sh, sw):
        buf = (np.empty((sh, sw, 3), dtype=np.uint8), np.empty((sh, sw), dtype=np.uint8))
        _CR_BUBBLE_TLS.buf = buf
    hsv, white_mask = buf
    cv2.cvtColor(sub, cv2.COLOR_BGR2HSV, dst=hsv)
    # 懸浮獎勵氣泡外框為高亮低飽和純白色圓角方框
    cv2.inRange(hsv, _CR_W_LO, _CR_W_HI, dst=white_mask)
    if cv2.countNonZero(white_mask) < 1800:
        return None
    cnts, _ = cv2.findContours(white_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for c in sorted(cnts, key=cv2.contourArea, reverse=True):
        x, y, w, h = cv2.boundingRect(c)
        if 58 <= w <= 112 and 58 <= h <= 116 and cv2.contourArea(c) >= 1800:
            # 排除冰晶實驗室藍色洞穴圖示（洞穴內部含大量亮青色 H≈95~108, S>140）
            ih, iw = h - 24, w - 24
            if ih > 0 and iw > 0:
                cmask = white_mask[y + 12 : y + h - 12, x + 12 : x + w - 12]
                cv2.inRange(hsv[y + 12 : y + h - 12, x + 12 : x + w - 12], _CR_C_LO, _CR_C_HI, dst=cmask)
                if float(cv2.countNonZero(cmask)) / float(ih * iw) > 0.22:
                    continue
            return (rx + x + w // 2, ry + y + h // 2)
    return None


class CollectResourcesTask(TaskModule):
    """自動收取探險掛機寶箱、城鎮倉庫免費補給資源與煉晶實驗室火晶提煉。"""

    task_key = "collect_resources"
    category = "daily"
    display_name = "收領免費資源（探險寶箱＋倉庫補給＋煉晶提煉）"
    max_steps_per_run = 28

    def on_start(self, fsm: GameStateMachine) -> None:
        self._explore_claim_tapped = False
        self._explore_done = False
        self._sidebar_scrolled = False
        self._warehouse_tapped = False
        self._sidebar_done = False
        self._jumped_to_warehouse = False
        self._warehouse_bubble_checked = False
        self._crystal_super_tapped = False
        self._crystal_refines_done = 0
        self._bubbles_tapped = 0
        self.claimed_items: list[str] = []

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        frame = obs.snapshot.frame
        scr = obs.screen_id

        if scr == "world_map":
            return ActionPlan(
                kind="tap_template",
                template_id="btn_world_to_city",
                expected_screen="main_city",
                reason="從野外世界地圖返回主城以執行收資源任務",
                check_blacklist=False,
            )

        if scr == "world_search_panel" or scr == "resource_tile_popup":
            return ActionPlan(kind="back", reason="收起野外面板準備返回主城", check_blacklist=False)

        if scr == "congrats_dismiss_popup":
            return ActionPlan(
                kind="tap_xy",
                target_xy=(360, 1135),
                reason="關閉獲得獎勵展示彈窗，繼續執行資源與煉晶提煉",
                check_blacklist=False,
            )

        if scr == "crystal_lab_screen":
            # 1) 若存在「-50% 每日特惠」粉紅標章，優先點一次右下「超級提煉1次」(#12，嚴禁點左側超級提煉多次)
            if not self._crystal_super_tapped and self.fsm.matcher.match_one(frame, "badge_crystal_50off").matched:
                self._crystal_super_tapped = True
                self.claimed_items.append("crystal_super_refine_50off")
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_crystal_super_once",
                    verify_roi=(200, 760, 480, 460),
                    reason="偵測到煉晶實驗室「-50% 每日特惠」，執行「超級提煉1次」(#12)",
                    check_blacklist=False,
                )

            # 2) 普通資源「提煉」(#11，僅消耗 5,000 生肉／煤／木／鐵，零鑽石) 連點至今日剩餘次數歸零
            if self._crystal_refines_done < 10:
                from ..vision.fast_features import fast_color_excess_ratio

                rem_txt = self.fsm.ocr.read_roi_text(frame, (220, 560, 260, 52), single_line=True).text.strip()
                b_patch = frame[624:694, 240:480]
                blue_r = fast_color_excess_ratio(b_patch, 0, 2, 35, 150)
                is_zero = ("：0" in rem_txt or ":0" in rem_txt or (rem_txt.endswith("0") and "10" not in rem_txt))
                if blue_r >= 0.25 and not is_zero and self.fsm.matcher.match_one(frame, "btn_crystal_refine").matched:
                    self._crystal_refines_done += 1
                    self.claimed_items.append("crystal_ordinary_refine")
                    return ActionPlan(
                        kind="tap_template",
                        template_id="btn_crystal_refine",
                        verify_roi=(200, 240, 320, 470),
                        poll_timeout_sec=0.65,
                        reason=f"點擊煉晶實驗室藍色普通資源「提煉」按鈕 (#11，第 {self._crystal_refines_done} 次, {rem_txt})",
                        check_blacklist=False,
                    )

            return ActionPlan(
                kind="back",
                expected_screen="main_city",
                reason="煉晶實驗室今日普通提煉與半價超級提煉均已完成，返回主城",
                check_blacklist=False,
            )

        if scr == "heal_troops_screen":
            # 剛才秒點主城「軍醫所傷兵」懸浮氣泡進入治療面板：嚴格只點右側藍色資源「治療」鈕 (570, 1220)，禁點中間黃色立即完成與加速鈕
            from ..vision.fast_features import fast_color_excess_ratio

            right_roi = (444, 1174, 250, 94)
            crop, _ = self.fsm.ocr.crop_roi(frame, right_roi)
            blue_ratio = fast_color_excess_ratio(crop, 0, 2, 25, 150)
            ocr_res = self.fsm.ocr.read_roi_text(frame, right_roi, single_line=False)
            norm_txt = self.fsm.ocr.normalize_zh(ocr_res.text)
            blocked, _ = self.fsm.ocr.check_text_blacklisted(ocr_res.text)
            if blue_ratio >= 0.22 and not blocked and ("立即" not in norm_txt) and ("加速" not in norm_txt) and ("治疗" in norm_txt or ":" in norm_txt):
                self.claimed_items.append("heal_wounded_started")
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(570, 1220),
                    expected_screen="main_city",
                    poll_timeout_sec=1.2,
                    blacklist_roi=right_roi,
                    reason=f"點擊右側藍色免費資源「治療」按鈕 (OCR='{ocr_res.text}')，嚴禁碰左側立即完成",
                )
            return ActionPlan(kind="back", expected_screen="main_city", poll_timeout_sec=0.9, reason=f"傷兵已在治療佇列中 (OCR='{ocr_res.text}')，安全返回主城", check_blacklist=False)

        if scr == "explore_idle_popup":
            self.claimed_items.append("explore_idle_popup_claimed")
            return ActionPlan(
                kind="tap_template",
                template_id="btn_explore_popup_claim",
                verify_roi=(180, 780, 360, 220),
                reason="點擊「掛機收益」彈窗底部綠色「領取」按鈕",
                check_blacklist=False,
            )

        if scr == "explore_screen":
            if not self._explore_claim_tapped:
                m_claim = self.fsm.matcher.match_one(frame, "btn_explore_claim")
                if m_claim.matched:
                    self._explore_claim_tapped = True
                    self.claimed_items.append("explore_idle_chest")
                    return ActionPlan(
                        kind="tap_template",
                        template_id="btn_explore_claim",
                        verify_roi=(150, 250, 420, 720),
                        reason="點擊探險掛機寶箱「領取」按鈕",
                        check_blacklist=False,
                    )
                self._explore_done = True
                import time as _time
                self.fsm.city_cache.explore_chest_retry_at = _time.time() + 300.0
                return ActionPlan(
                    kind="back",
                    expected_screen="main_city",
                    reason="探險掛機寶箱目前無可領取收益（設定 5 分鐘冷卻防重複進入），返回主城",
                    check_blacklist=False,
                )

            self._explore_done = True
            return ActionPlan(
                kind="back",
                expected_screen="main_city",
                reason="已完成探險掛機收益領取，返回主城",
                check_blacklist=False,
            )

        if scr == "left_sidebar":
            m_wh = self.fsm.matcher.match_one(frame, "item_sidebar_warehouse_ready")
            if m_wh.matched and not self._warehouse_tapped:
                self._warehouse_tapped = True
                self._sidebar_done = True
                self._jumped_to_warehouse = True
                self.claimed_items.append("warehouse_supply_jump")
                tap_pt = (404, m_wh.center[1])
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=tap_pt,
                    reason="點擊左側城鎮總覽「倉庫補給：已完成」綠色打勾鈕",
                    check_blacklist=False,
                )

            if not self._sidebar_scrolled:
                self._sidebar_scrolled = True
                # v6.15/v6.23 防側欄記憶捲底空滑：擴大底區至 y=640..875，涵蓋半捲狀態之戰爭學院／專家底列，免做無效下滑！
                sb_bot_txt = self.fsm.ocr.normalize_zh(
                    self.fsm.ocr.read_roi_text(frame, (30, 640, 350, 235), single_line=False).text
                )
                if not any(k in sb_bot_txt for k in ("专家", "阵线", "最后", "战争学院", "雪原", "游历", "仓库", "补给", "炼晶", "地心", "宠物", "晨曦")):
                    return ActionPlan(
                        kind="swipe",
                        swipe_coords=(195, 760, 195, 320, 420),
                        verify_roi=(45, 315, 310, 515),
                        poll_timeout_sec=2.45,
                        reason="向下捲動左側城鎮總覽以檢查「倉庫補給」狀態（v6.51 延長慣性捲動等待至 2.45s 杜絕早判逾時）",
                        check_blacklist=False,
                    )

            self._sidebar_done = True
            return ActionPlan(
                kind="tap_template",
                template_id="btn_left_sidebar_close",
                expected_screen="main_city",
                poll_timeout_sec=2.8,
                reason="倉庫補給已處理或冷卻中，點擊面板右緣收合箭頭返回主城（v6.51 對齊 2.8s 收合等待）",
                check_blacklist=False,
            )

        if scr == "main_city":
            # 最高優先：「看到圖像點就對了」！只要主城畫面出現倉庫木寶箱、募兵所、軍醫所、燈塔、紀念碑或收兵氣泡，立即秒點
            if self._bubbles_tapped < 6:
                hit = self.fsm.city_cache.detect_city_bubble(frame, self.fsm.matcher)
                if hit is not None:
                    self._bubbles_tapped += 1
                    cd_sec = 600.0 if hit.kind == "bubble_lighthouse_hero" else 35.0
                    self.fsm.city_cache.mark_bubble_tapped(hit.center, cooldown_sec=cd_sec)
                    self.claimed_items.append(f"bubble:{hit.kind}")
                    bx, by = hit.center
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(bx, by),
                        verify_roi=(max(0, bx - 90), max(0, by - 90), 180, 180),
                        poll_timeout_sec=0.70,
                        reason=f"看到主城「{hit.label}」圖像立即點擊 {hit.center} (信心度={hit.score:.2f})",
                        check_blacklist=False,
                    )

            # 若剛從左側總覽跳轉至倉庫鏡頭，檢查中央是否出現免費補給懸浮氣泡
            if self._jumped_to_warehouse and not self._warehouse_bubble_checked:
                self._warehouse_bubble_checked = True
                bubble_xy = find_center_white_reward_bubble(frame)
                if bubble_xy is not None:
                    self.claimed_items.append("warehouse_floating_bubble")
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=bubble_xy,
                        poll_timeout_sec=0.70,
                        reason=f"點擊倉庫上方懸浮免費資源補給氣泡 {bubble_xy}",
                        check_blacklist=False,
                    )

            if not self._explore_done:
                import time as _time
                if _time.time() >= self.fsm.city_cache.explore_chest_retry_at and has_red_badge(frame, (68, 1166, 50, 42), min_pixels=12):
                    return ActionPlan(
                        kind="tap_template",
                        template_id="anchor_main_nav_explore",
                        expected_screen="explore_screen",
                        reason="偵測到左下探險紅點，進入領取掛機收益寶箱",
                        check_blacklist=False,
                    )
                self._explore_done = True

            if not self._sidebar_done:
                if self.fsm.city_cache.sidebar_is_fresh(max_age_sec=90.0):
                    self._sidebar_done = True
                else:
                    m_open = self.fsm.matcher.match_one(frame, "btn_left_sidebar_open")
                    if m_open.matched:
                        return ActionPlan(
                            kind="tap_template",
                            template_id="btn_left_sidebar_open",
                            expected_screen="left_sidebar",
                            poll_timeout_sec=2.8,
                            reason="展開主城左側「城鎮」總覽面板一次同步全部佇列與倉庫狀態（v6.64 延至 2.8s 消除展開假逾時）",
                            check_blacklist=False,
                        )
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(17, 542),
                        expected_screen="left_sidebar",
                        poll_timeout_sec=2.8,
                        reason="點擊左側邊緣展開「城鎮」總覽面板（v6.64 延至 2.8s）",
                        check_blacklist=False,
                    )

            summary = ",".join(self.claimed_items) if self.claimed_items else "no_pending_rewards"
            return ActionPlan(kind="done", reason=f"收資源與主城氣泡秒點完成 ({summary})")

        # 其他非預期子畫面：若左上角有通用返回箭頭，優先點左上「←」(46,38) 並對頂層子頁鎖定等 main_city 3.2s 防連點穿透主城領主頭像（v6.64）
        if self.fsm.matcher.match_one(frame, "btn_universal_back_arrow").matched:
            top_subpages = (
                "alliance_menu",
                "heroes_screen",
                "bag_screen",
                "nomadic_shop_screen",
                "mail_screen",
                "chief_profile_screen",
                "explore_screen",
                "vip_screen",
            )
            return ActionPlan(
                kind="tap_xy",
                target_xy=(46, 38),
                expected_screen="main_city" if scr in top_subpages else None,
                poll_timeout_sec=3.2 if scr in top_subpages else 2.6,
                reason=f"從未預期畫面 {scr} 點擊左上「←」(46,38) 安全返回主城（v6.64 延長等待防連點穿透領主頭像）",
                check_blacklist=False,
            )
        return ActionPlan(kind="back", poll_timeout_sec=2.6, reason=f"從未預期畫面 {scr} 安全返回主城", check_blacklist=False)
