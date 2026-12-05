"""最佳點擊路徑判斷、5 分鐘必檢巡邏與無效試探自動淘汰引擎（wos_bot/path_optimizer.py）。

核心設計（實戰驗證版）：
1. 強制 5 分鐘全員巡檢保證（5-Minute Patrol Guarantee）：
   - 潛入紅點成功消除或領到獎勵：立即可隨時接續新紅點（0~30 秒微冷卻防動畫殘影）。
   - 潛入紅點探索完所有安全子項目仍無法消除（如未達標活動或純課金公告）：最長僅冷卻 **300 秒（5 分鐘）**，
     絕不退避到 30 分鐘或 2 小時，確保使用者指定的全部紅點每 5 分鐘必定重新檢查一次！
   - 動態重置：只要某顆紅點在畫面上真正消失，立即清零冷卻與空轉紀錄；下次再亮起時第 1 秒即刻處理。
2. 無效點擊座標黑洞記憶（Dead-Coordinate Probe Pruning）：
   - 記錄每個已知畫面上 `tap_xy` 是否實際改變畫面；連續 3 次 `changed=False` 無效試探自動封鎖該死角座標格，
     徹底去掉不需要的無效點擊試探。
3. 紅點智慧錨點與精準入口吸附（Smart Anchor & Entry Snapping）：
   - 將紅點右上角座標直接映射至 15 大指定功能的精準模板或按鈕中心，零試探一步到位。
"""

from __future__ import annotations

import atexit
import json
import time
import weakref
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np

from .vision.fast_features import fast_dhash, fast_phash, hash_hamming


# 硬性上限：任何未消除紅點最長冷卻 300 秒（5 分鐘），確保每 5 分鐘必重新檢查！
MAX_PATROL_COOLDOWN_SEC: float = 300.0


def compute_ui_dhash(
    frame_bgr: np.ndarray,
    roi: Tuple[int, int, int, int] = (20, 120, 680, 1080),
) -> str:
    """v6 步長降採樣 64-bit dHash（實測 ~0.07 ms，較全尺寸 resize 快 25+ 倍），供 5 分鐘重檢早退使用。"""
    return fast_dhash(frame_bgr, roi=roi)


def compute_ui_phash(
    frame_bgr: np.ndarray,
    roi: Tuple[int, int, int, int] = (20, 120, 680, 1080),
) -> str:
    """v6 步長降採樣 64-bit DCT 感知雜湊（Fast pHash ~0.13 ms），抗飄雪與輕微亮暗閃爍。"""
    return fast_phash(frame_bgr, roi=roi)


def dhash_hamming(h1: str, h2: str) -> int:
    """計算兩個 16 進位 64-bit 雜湊（dHash / pHash）的漢明距離（0=完全相同，<=5 視為同介面未變化）。"""
    return hash_hamming(h1, h2)


@dataclass
class AnchorSnapRule:
    screen_id: str
    approx_dot_xy: Tuple[int, int]
    radius_px: float
    template_id: str
    expected_screen: str
    label: str
    exact_tap_xy: Optional[Tuple[int, int]] = None


# 從 720x1280 實機測試驗證的 15 大紅點精準吸附規則表
KNOWN_DOT_ANCHOR_SNAPS: Tuple[AnchorSnapRule, ...] = (
    # 底部導覽五天王 (#08, #07, #06, #05, #04)
    AnchorSnapRule("main_city", (99, 1189), 48.0, "anchor_main_nav_explore", "explore_screen", "主城底部「探險」(#08)", (62, 1235)),
    AnchorSnapRule("main_city", (217, 1189), 48.0, "nav_heroes", "heroes_screen", "主城底部「英雄」(#07)", (182, 1235)),
    AnchorSnapRule("main_city", (332, 1189), 48.0, "nav_bag", "bag_screen", "主城底部「背包」(#06)", (305, 1235)),
    AnchorSnapRule("main_city", (447, 1189), 48.0, "nav_shop", "", "主城底部「商店」(#05)", (418, 1235)),
    AnchorSnapRule("main_city", (562, 1189), 54.0, "nav_alliance", "alliance_menu", "主城底部「聯盟」(#04)", (534, 1235)),
    # 右側功能三按鈕 (#01, #02, #03)
    AnchorSnapRule("main_city", (692, 830), 44.0, "", "pet_skill_popup", "主城右側「寵物技能」(#01)", (668, 862)),
    AnchorSnapRule("main_city", (692, 923), 44.0, "", "chief_order_screen", "主城右側「律令所領主指令」(#02)", (668, 954)),
    AnchorSnapRule("main_city", (691, 1017), 46.0, "btn_mail", "mail_screen", "主城右側「郵件」(#03)", (667, 1047)),
    # 左側佇列與左下任務 (#09)
    AnchorSnapRule("main_city", (29, 507), 44.0, "btn_left_sidebar_open", "left_sidebar", "主城左側「佇列總覽」(#09)", (18, 535)),
    AnchorSnapRule("main_city", (66, 1029), 46.0, "btn_main_missions", "daily_missions_screen", "主城左下「每日任務」", (48, 1038)),
    # 頂部領主頭像、統帥 VIP、右上商城與右上活動群 (#00, #13, #14, #15)
    AnchorSnapRule("main_city", (86, 9), 42.0, "", "", "主城左上「領主頭像（寶石升級／點讚）」", (65, 45)),
    AnchorSnapRule("main_city", (566, 56), 44.0, "", "vip_screen", "主城頂部「統帥 VIP」(#13)", (515, 58)),
    AnchorSnapRule("main_city", (711, 55), 38.0, "", "", "主城右上「橘色購物車商城」(#14)", (685, 58)),
    AnchorSnapRule("main_city", (582, 123), 42.0, "", "", "主城右上「夢境尋憶／活動首格」(#15)", (558, 145)),
    AnchorSnapRule("main_city", (693, 123), 42.0, "", "", "主城右上「常規活動」", (665, 145)),
    AnchorSnapRule("main_city", (582, 218), 42.0, "", "", "主城右上「銀霜商鋪／活動次列左」", (558, 240)),
    AnchorSnapRule("main_city", (693, 218), 42.0, "", "", "主城右上「超值活動」", (665, 240)),
    AnchorSnapRule("main_city", (693, 314), 42.0, "", "", "主城右上「雪域兵器聯賽／活動三列」", (665, 336)),
    AnchorSnapRule("main_city", (693, 409), 42.0, "", "", "主城右上「登錄好禮」", (665, 435)),
    # 聯盟主選單內部高價值入口
    AnchorSnapRule("alliance_menu", (681, 621), 55.0, "btn_alliance_chest_entry", "alliance_chest_screen", "聯盟「聯盟寶箱」", (516, 675)),
    AnchorSnapRule("alliance_menu", (685, 890), 55.0, "btn_alliance_tech_entry", "alliance_tech_screen", "聯盟「聯盟科技」", (516, 932)),
    AnchorSnapRule("alliance_menu", (685, 1025), 55.0, "btn_alliance_help_entry", "alliance_help_screen", "聯盟「聯盟互助」", (516, 1064)),
)


class PathOptimizer:
    """持久化記錄紅點消除紀錄、5 分鐘巡檢排程與無效點擊黑洞，提供自動最佳路徑決策。"""

    # 預先植入從 40 小時日誌驗證的永久無效盲點（例如主城未展開圓環時盲點 360,895 失敗 311 次）
    _PERMANENT_DEAD_CELLS = frozenset(
        {
            ("main_city", 360 // 32, 895 // 32),
        }
    )

    def __init__(self, storage_path: Optional[Path] = None) -> None:
        self.storage_path = storage_path
        self.red_dots: Dict[str, Dict[str, Any]] = {}
        self.dead_taps: Dict[str, Dict[str, Any]] = {}
        self._dirty = False
        self._last_save_mono: float = 0.0
        self._save_min_interval_sec: float = 8.0
        if self.storage_path is not None:
            self.load()
        ref = weakref.ref(self)
        atexit.register(lambda r=ref: r().save(force=True) if r() is not None else None)

    @staticmethod
    def dot_key(screen_id: str, pt: Tuple[int, int]) -> str:
        return f"{screen_id}:{int(pt[0]) // 28}:{int(pt[1]) // 28}"

    @staticmethod
    def tap_key(screen_id: str, pt: Tuple[int, int]) -> str:
        return f"{screen_id}:{int(pt[0]) // 32}:{int(pt[1]) // 32}"

    def load(self) -> None:
        if self.storage_path is None or not self.storage_path.exists():
            return
        try:
            raw = json.loads(self.storage_path.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                now = time.time()
                self.red_dots = dict(raw.get("red_dots") or {})
                # 強制將任何舊版超過 5 分鐘（300 秒）的退避時間截斷至 300 秒以內！
                for rec in self.red_dots.values():
                    if float(rec.get("cooldown_until", 0.0)) > now + MAX_PATROL_COOLDOWN_SEC:
                        rec["cooldown_until"] = round(now + MAX_PATROL_COOLDOWN_SEC, 2)
                        self._dirty = True
                self.dead_taps = dict(raw.get("dead_taps") or {})
        except Exception:
            pass

    def save(self, force: bool = False) -> None:
        if self.storage_path is None or not self._dirty:
            return
        now_m = time.perf_counter()
        if not force and self._last_save_mono > 0.0 and (now_m - self._last_save_mono) < self._save_min_interval_sec:
            return
        try:
            now = time.time()
            kept_dots = {
                k: v
                for k, v in self.red_dots.items()
                if float(v.get("last_seen_ts", now)) > (now - 86400.0)
            }
            kept_taps = {
                k: v
                for k, v in self.dead_taps.items()
                if float(v.get("updated_ts", now)) > (now - 86400.0)
            }
            self.storage_path.parent.mkdir(parents=True, exist_ok=True)
            self.storage_path.write_text(
                json.dumps({"red_dots": kept_dots, "dead_taps": kept_taps}, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            self._dirty = False
            self._last_save_mono = now_m
        except Exception:
            pass

    def record_subpage_fingerprint(
        self,
        screen_id: str,
        dot_center: Tuple[int, int],
        ui_dhash: str,
    ) -> None:
        """記錄常駐未消紅點的子頁首幀 dHash 指紋，供 5 分鐘後重檢快速比對是否無新變化。"""
        if not screen_id or screen_id == "unknown" or not ui_dhash:
            return
        now = time.time()
        dk = self.dot_key(screen_id, dot_center)
        rec = self.red_dots.setdefault(
            dk,
            {
                "claims": 0,
                "cleared_count": 0,
                "empty_dives": 0,
                "consec_empty": 0,
                "cooldown_until": 0.0,
                "last_seen_ts": round(now, 2),
            },
        )
        rec["empty_ui_dhash"] = ui_dhash
        rec["empty_ui_dhash_ts"] = round(now, 2)
        self._dirty = True
        self.save(force=False)

    def is_subpage_fingerprint_unchanged(
        self,
        screen_id: str,
        dot_center: Tuple[int, int],
        ui_dhash: str,
        max_hamming: int = 5,
    ) -> bool:
        """檢查目前子頁首幀指紋是否與上次無獎勵空探時一致（漢明距離 <= max_hamming），用於 1 步快檢早退。"""
        if not screen_id or screen_id == "unknown" or not ui_dhash:
            return False
        rec = self.red_dots.get(self.dot_key(screen_id, dot_center))
        if not rec:
            return False
        prev_hash = str(rec.get("empty_ui_dhash", ""))
        if not prev_hash:
            return False
        # 需至少空探過 1 次且距今不超過 2 小時（避免跨日活動重置後誤早退）
        if int(rec.get("consec_empty", 0)) < 1:
            return False
        if (time.time() - float(rec.get("empty_ui_dhash_ts", 0.0))) > 7200.0:
            return False
        return dhash_hamming(prev_hash, ui_dhash) <= max_hamming

    # -------------------- 1. 紅點 5 分鐘巡檢冷卻與消除重置 --------------------

    def sync_visible_dots_and_filter(
        self,
        screen_id: str,
        candidates: List[Any],
    ) -> List[Any]:
        """比對當前畫面可見紅點清單：
        1. 若先前曾記錄的紅點「已不在畫面上」，代表紅點已消除 -> 立即清零冷卻與空轉計數，下次再亮秒清！
        2. 過濾仍在 5 分鐘（<= 300s）巡檢冷卻視窗內的常駐紅點，確保每顆紅點每 5 分鐘必重新檢查一次。
        """
        if not screen_id or screen_id == "unknown":
            return list(candidates)

        now = time.time()
        visible_keys = {self.dot_key(screen_id, c.center) for c in candidates}

        prefix = f"{screen_id}:"
        for k, rec in list(self.red_dots.items()):
            if k.startswith(prefix) and k not in visible_keys:
                if int(rec.get("consec_empty", 0)) > 0 or float(rec.get("cooldown_until", 0.0)) > 0.0:
                    rec["consec_empty"] = 0
                    rec["cooldown_until"] = 0.0
                    rec["cleared_count"] = int(rec.get("cleared_count", 0)) + 1
                    self._dirty = True

        kept: List[Any] = []
        for c in candidates:
            dk = self.dot_key(screen_id, c.center)
            rec = self.red_dots.get(dk)
            if rec is not None:
                rec["last_seen_ts"] = round(now, 2)
                cd_until = float(rec.get("cooldown_until", 0.0))
                if cd_until > now + MAX_PATROL_COOLDOWN_SEC:
                    cd_until = now + MAX_PATROL_COOLDOWN_SEC
                    rec["cooldown_until"] = round(cd_until, 2)
                    self._dirty = True
                if cd_until > now:
                    continue
            kept.append(c)

        if self._dirty:
            self.save()
        return kept

    def dot_priority_score(self, screen_id: str, dot_center: Tuple[int, int]) -> float:
        """計算紅點歷史消除／領獎報酬分數（越高越優先）。"""
        rec = self.red_dots.get(self.dot_key(screen_id, dot_center))
        if not rec:
            return 0.65
        claims = int(rec.get("claims", 0)) + int(rec.get("cleared_count", 0)) * 2
        empty = int(rec.get("empty_dives", 0))
        return (claims + 1.0) / (claims + empty + 2.0)

    def record_red_dot_dive_result(
        self,
        screen_id: str,
        dot_center: Tuple[int, int],
        rewards_claimed_delta: int,
        dot_cleared: bool = False,
    ) -> float:
        """記錄單顆紅點完整探索／最佳路徑執行結果：
        - 若紅點已消除 (`dot_cleared=True`)：0 秒冷卻（隨時迎接下次新紅點）。
        - 若領到獎勵但紅點尚存：短暫 15 秒微緩衝後可再次複查。
        - 若探索完所有安全按鈕仍無法消除：固定冷卻 **300 秒（5 分鐘）**，5 分鐘後準時再次檢查！
        """
        if not screen_id or screen_id == "unknown":
            return 0.0
        now = time.time()
        dk = self.dot_key(screen_id, dot_center)
        rec = self.red_dots.setdefault(
            dk,
            {
                "claims": 0,
                "cleared_count": 0,
                "empty_dives": 0,
                "consec_empty": 0,
                "cooldown_until": 0.0,
                "last_seen_ts": round(now, 2),
            },
        )
        rec["last_seen_ts"] = round(now, 2)

        if dot_cleared:
            rec["cleared_count"] = int(rec.get("cleared_count", 0)) + 1
            if rewards_claimed_delta > 0:
                rec["claims"] = int(rec.get("claims", 0)) + int(rewards_claimed_delta)
            rec["consec_empty"] = 0
            rec.pop("empty_ui_dhash", None)
            cd_sec = 0.0
        elif rewards_claimed_delta > 0:
            rec["claims"] = int(rec.get("claims", 0)) + int(rewards_claimed_delta)
            rec["consec_empty"] = 0
            rec.pop("empty_ui_dhash", None)
            cd_sec = 20.0
        else:
            rec["empty_dives"] = int(rec.get("empty_dives", 0)) + 1
            rec["consec_empty"] = int(rec.get("consec_empty", 0)) + 1
            # 嚴格遵守使用者要求：每 5 分鐘（300 秒）必重新檢查一次，絕不超過 300 秒！
            cd_sec = MAX_PATROL_COOLDOWN_SEC

        rec["cooldown_until"] = round(now + cd_sec, 2) if cd_sec > 0 else 0.0
        self._dirty = True
        self.save(force=True)
        return cd_sec

    # -------------------- 2. 無效座標試探封鎖 --------------------

    def is_tap_blackholed(self, screen_id: str, xy: Tuple[int, int]) -> bool:
        if not screen_id or screen_id == "unknown":
            return False
        cell_tuple = (screen_id, int(xy[0]) // 32, int(xy[1]) // 32)
        if cell_tuple in self._PERMANENT_DEAD_CELLS:
            return True
        rec = self.dead_taps.get(self.tap_key(screen_id, xy))
        if rec is None:
            return False
        return float(rec.get("blocked_until", 0.0)) > time.time()

    def record_tap_outcome(self, screen_id: str, xy: Tuple[int, int], progressed: bool) -> None:
        if not screen_id or screen_id in ("unknown", "paused"):
            return
        now = time.time()
        tk = self.tap_key(screen_id, xy)
        rec = self.dead_taps.setdefault(
            tk,
            {"consec_noop": 0, "total_noop": 0, "total_ok": 0, "blocked_until": 0.0, "updated_ts": round(now, 2)},
        )
        rec["updated_ts"] = round(now, 2)
        if progressed:
            rec["consec_noop"] = 0
            rec["total_ok"] = int(rec.get("total_ok", 0)) + 1
            rec["blocked_until"] = 0.0
        else:
            cn = int(rec.get("consec_noop", 0)) + 1
            rec["consec_noop"] = cn
            rec["total_noop"] = int(rec.get("total_noop", 0)) + 1
            if cn >= 3:
                # 死角座標封鎖 5 分鐘（與 5 分鐘巡檢週期對齊，不影響新彈出元件）
                rec["blocked_until"] = round(now + MAX_PATROL_COOLDOWN_SEC, 2)
        self._dirty = True
        self.save()

    # -------------------- 3. 紅點智慧錨點吸附 --------------------

    @staticmethod
    def snap_red_dot_to_anchor(
        screen_id: str,
        dot_center: Tuple[int, int],
    ) -> Optional[AnchorSnapRule]:
        """若紅點位於已知導覽按鈕或 15 大指定項目右上角，回傳對應精準規則（模板或實測中心座標）。"""
        cx, cy = dot_center
        best: Optional[AnchorSnapRule] = None
        best_d2 = float("inf")
        for rule in KNOWN_DOT_ANCHOR_SNAPS:
            if rule.screen_id != screen_id:
                continue
            dx = cx - rule.approx_dot_xy[0]
            dy = cy - rule.approx_dot_xy[1]
            d2 = float(dx * dx + dy * dy)
            if d2 <= rule.radius_px * rule.radius_px and d2 < best_d2:
                best = rule
                best_d2 = d2
        return best
