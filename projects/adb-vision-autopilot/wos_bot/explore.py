"""探索模式引擎（explore_mode，預設關閉）：嘗試未記錄過的按鈕以擴充流程圖，嚴格遵守黑名單。

對應規格【三、5 & 6】：
1. 由 config.yaml 的 general.explore_mode 控制開關（預設 false）。
2. 開啟時，掃描目前畫面上尚未記錄於 screen_graph.db (actions 表) 的文字按鈕。
3. 嚴格遵守 blacklist.yaml：若按鈕或周邊局部 ROI 讀到「購買、儲值、鑽石、確認消耗、解散、退出聯盟、刪除」等字樣，
   一律禁止點擊並立即回傳返回動作（ActionPlan(kind='back')）。
"""

from __future__ import annotations

import logging
import re
from typing import Optional, Tuple

import numpy as np

from .screen_graph import ScreenGraphDB
from .state_machine import ActionPlan
from .vision.ocr_engine import RoiOcrEngine


def _parse_xy_from_spec(spec: str) -> Optional[Tuple[int, int]]:
    m = re.match(r"^xy:(\d+),(\d+)$", spec.strip())
    if not m:
        return None
    return (int(m.group(1)), int(m.group(2)))


class ScreenExplorer:
    """在 explore_mode=True 時安全探索未知按鈕並擴充 screen_graph.db。"""

    def __init__(
        self,
        enabled: bool,
        graph_db: ScreenGraphDB,
        ocr: RoiOcrEngine,
        scan_roi: Tuple[int, int, int, int] = (16, 96, 688, 1170),
        dedup_radius_px: float = 36.0,
        logger: Optional[logging.Logger] = None,
    ) -> None:
        self.enabled = bool(enabled)
        self.graph_db = graph_db
        self.ocr = ocr
        self.scan_roi = scan_roi
        self.dedup_radius_px = float(dedup_radius_px)
        self.log = logger or logging.getLogger("wos_bot.explore")

    def choose_explore_plan(self, screen_id: str, frame_bgr: np.ndarray) -> Optional[ActionPlan]:
        """在指定畫面上挑選一個尚未記錄於 actions 表的安全按鈕；若偵測到黑名單按鈕則回傳返回鍵計畫。"""
        if not self.enabled or not screen_id or screen_id in ("unknown", "paused"):
            return None

        known_actions = self.graph_db.get_actions_from(screen_id, include_expired=True)
        known_pts: list[Tuple[int, int]] = []
        for act in known_actions:
            pt = _parse_xy_from_spec(act.target_spec)
            if pt is not None:
                known_pts.append(pt)

        r_sq = self.dedup_radius_px * self.dedup_radius_px
        boxes = self.ocr.detect_boxes_in_roi(frame_bgr, self.scan_roi, min_conf=0.72)

        # 全域安全防護第一關：只要目前畫面／彈窗內任一文字區塊出現黑名單字樣（如鑽石、儲值、¥30、退盟），
        # 探索模式一律拒絕點擊該畫面任何元件，直接回傳返回鍵關閉危險視窗！
        # v6.39：同步 state_machine.py，郵件戰報標題豁免「集結」誤殺（如「集结防守失败」），鑽石／現金／刪除／退盟絕不豁免！
        mail_exempt = {"集结", "集結"} if screen_id == "mail_screen" else None
        for box in boxes:
            txt_chk = box.text.strip()
            if not txt_chk:
                continue
            blocked_any, rule_any = self.ocr.check_text_blacklisted(txt_chk, exempt_keywords=mail_exempt)
            if blocked_any:
                self.log.warning(
                    "[探索模式黑名單攔截] 畫面 %s 偵測到高風險文字「%s」%s 命中規則 %s，整頁禁止探索並改按返回！",
                    screen_id,
                    txt_chk,
                    box.center,
                    rule_any,
                )
                return ActionPlan(
                    kind="back",
                    reason=f"探索模式攔截黑名單文字「{txt_chk}」({rule_any}) -> 強制返回",
                    check_blacklist=False,
                )

        for box in boxes:
            txt = box.text.strip()
            # 過濾純數字（資源量、倒數秒數、座標）避免誤把資源顯示列當成按鈕
            if not txt or re.fullmatch(r"[\d,.:/\-+%萬万億亿kKmMbB\s]+", txt):
                continue

            cx, cy = box.center
            if any((cx - kx) ** 2 + (cy - ky) ** 2 <= r_sq for kx, ky in known_pts):
                continue

            # 第一道檢查：文字本身是否命中黑名單
            blocked, rule = self.ocr.check_text_blacklisted(txt, exempt_keywords=mail_exempt)
            if not blocked:
                # 第二道檢查：擴大按鈕周邊局部區域（捕捉下方緊鄰的「鑽石 500」或「¥30」標價）
                around = self.ocr.roi_around_point(cx, cy, width=180, height=96)
                blocked, rule, _ = self.ocr.check_blacklist_in_roi(frame_bgr, around, exempt_keywords=mail_exempt)

            if blocked:
                self.log.warning(
                    "[探索模式黑名單攔截] 畫面 %s 按鈕「%s」%s 命中規則 %s，一律不點並改按返回！",
                    screen_id,
                    txt,
                    (cx, cy),
                    rule,
                )
                return ActionPlan(
                    kind="back",
                    reason=f"探索模式攔截黑名單按鈕「{txt}」({rule}) -> 強制返回",
                    check_blacklist=False,
                )

            return ActionPlan(
                kind="tap_xy",
                target_xy=(cx, cy),
                reason=f"探索模式嘗試未記錄按鈕「{txt}」({cx},{cy}) 擴充流程圖",
                check_blacklist=True,
            )

        return None
