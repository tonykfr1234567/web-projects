"""5 分鐘全員巡檢 ＋ 最佳路徑重播 ＋ 單一紅點死磕消除與路徑蒸餾引擎（wos_bot/tasks/red_dot_cleaner.py）。

核心能力（依實機 15 張指定紅點驗證打造）：
1. 單一紅點鎖定消除（Single-Dot Lock & Probe-Until-Cleared）：
   - 鎖定一顆紅點後，持續在其子畫面內執行最佳路徑或安全試探（彩色免費領獎鈕、子分頁紅點、頂部分頁橫滑、清單縱滑），
     直到回到主城確認該紅點真正消失（`dot_cleared=True`），才推進下一顆紅點；若遇純課金／未達標常駐紅點，走完試探上限後
     排入 5 分鐘重檢計時，不卡死其他紅點。
2. 最佳路徑自動蒸餾與零試探重播（Optimal Path Distillation & Replay）：
   - 內建 15 大指定紅點／氣泡的零廢步最佳路徑處理器（寵物綠錘技能＋尋寶發光寶箱＋聯盟寶藏一鍵領取、律令所雙態頒布、
     游蕩商人零鑽石白框＋免費刷新、神秘商店免費刷新、煉晶實驗室普通提煉＋5折超級提煉1次、統帥登錄日曆、商城免費木寶箱等）。
   - 對新活動紅點探索成功消除後，自動剔除所有 `changed=False` 無效試探點擊，蒸餾最短有效序列存入
     `screen_graph/optimal_red_dot_paths.json`，下次直接按最佳路徑一步到位！
3. 強制每 5 分鐘（<= 300 秒）依序巡檢全部指定紅點，嚴守零鑽石、零現金、不碰戰鬥寵物技能與退盟紅線。
"""

from __future__ import annotations

import json
import threading
import time
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

import cv2
import numpy as np

from ..city_cache import has_red_badge
from ..optimal_paths import OptimalPathStore, match_watched_target_by_dot
from ..path_optimizer import MAX_PATROL_COOLDOWN_SEC, compute_ui_dhash, compute_ui_phash
from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation, StepOutcome
from ..vision.fast_features import classify_button_state, fast_color_excess_ratio, fast_gray_mean, fast_hsv_v_mean
from ..vision.red_dot import DEFAULT_EXCLUSION_ZONES, MAIN_CITY_PACK_ZONES, HsvRedDotDetector, RedDotCandidate
from .base import TaskModule

_PET_R1_LO = np.array([0, 110, 110], dtype=np.uint8)
_PET_R1_HI = np.array([12, 255, 255], dtype=np.uint8)
_PET_R2_LO = np.array([165, 110, 110], dtype=np.uint8)
_PET_R2_HI = np.array([180, 255, 255], dtype=np.uint8)
_PET_G_LO = np.array([40, 120, 150], dtype=np.uint8)
_PET_G_HI = np.array([82, 255, 255], dtype=np.uint8)
_PET_DARK_LO = np.array([0, 0, 0], dtype=np.uint8)
_PET_DARK_HI = np.array([180, 255, 74], dtype=np.uint8)
_PET_HSV_TLS = threading.local()

# v6.51 Benchmark AR：模組層常數＋TLS 預配置 dst= 緩衝區（0 誤差，取代全圖／重複 BGR2HSV 與布林遮罩）
_CO_R1_LO = np.array([0, 140, 160], dtype=np.uint8)
_CO_R1_HI = np.array([10, 255, 255], dtype=np.uint8)
_CO_R2_LO = np.array([168, 140, 160], dtype=np.uint8)
_CO_R2_HI = np.array([180, 255, 255], dtype=np.uint8)
_CO_SLOTS: Tuple[Tuple[int, int, int, int], ...] = (
    (230, 175, 130, 125),
    (505, 175, 130, 125),
    (230, 495, 130, 128),
    (505, 495, 130, 128),
    (230, 820, 130, 127),
    (505, 820, 130, 127),
)
_PA_GREEN_LO = np.array([45, 130, 130], dtype=np.uint8)
_PA_GREEN_HI = np.array([78, 255, 255], dtype=np.uint8)
_PA_WHITE_LO = np.array([0, 0, 218], dtype=np.uint8)
_TL_WHITE_LO = np.array([0, 0, 220], dtype=np.uint8)
_TL_WHITE_HI = np.array([180, 45, 255], dtype=np.uint8)
_PA_WHITE_HI = np.array([180, 68, 255], dtype=np.uint8)
_SHOP_WHITE_LO = np.array([0, 0, 225], dtype=np.uint8)
_SHOP_WHITE_HI = np.array([180, 35, 255], dtype=np.uint8)
_SHOP_GREEN_LO = np.array([42, 110, 120], dtype=np.uint8)
_SHOP_GREEN_HI = np.array([78, 255, 255], dtype=np.uint8)
_L7_GOLD_LO = np.array([10, 90, 170], dtype=np.uint8)
_L7_GOLD_HI = np.array([38, 255, 255], dtype=np.uint8)
_L7_CHK_LO = np.array([42, 140, 150], dtype=np.uint8)
_L7_CHK_HI = np.array([80, 255, 255], dtype=np.uint8)
# v6.54 Benchmark AU2a：神秘商店綠底必買卡常數（TLS dst=＋countNonZero<5000 早退＋整數行和，快 2.55x、0 差）
_MS_G_LO = np.array([38, 95, 90], dtype=np.uint8)
_MS_G_HI = np.array([85, 255, 255], dtype=np.uint8)
_MS_COLS: Tuple[Tuple[int, int], ...] = ((40, 238), (260, 458), (480, 678))

_SAFE_CLAIM_EXACT = {
    "领取",
    "一键领取",
    "免费",
    "免费领取",
    "全部领取",
    "点击领取",
    "可领取",
    "签到",
    "宝藏分享",
    "每日免费",
    "开启",
    "扫荡",
    "寻宝",
    "开始寻宝",
    "派遣",
}

_FORBIDDEN_CLAIM_SUBSTR = (
    "前往",
    "购买",
    "充值",
    "储值",
    "钻石",
    "立即",
    "已领",
    "未达",
    "明日",
    "解锁",
    "激活",
    "继续领取",  # 橘色付費通行證誘點鈕，絕不觸碰！
    "存储",      # 銀行鑽石定存，絕不觸碰！
    "存入",
    "每日限购",  # 遊歷補給 1000 鑽購買列，絕不觸碰！
    "周卡",
    "月卡",
    "特惠",
    "礼包",
    "商店",
    "删除",
    "退出",
    "解散",
    "盟友分享",  # 分頁標題而非領獎鈕
    "我的分享",  # 分頁標題而非領獎鈕
    "元",
    "¥",
    "$",
)

# 寵物技能彈窗內 5 個和平內政綠錘技能精準座標（嚴禁觸碰橘色雙劍戰鬥技能）
_PEACEFUL_PET_SKILL_PTS: Tuple[Tuple[int, int], ...] = (
    (121, 290),
    (268, 290),
    (414, 290),
    (560, 290),
    (268, 437),
)


class RedDotCleanerTask(TaskModule):
    """結合 15 大必檢最佳路徑、單點鎖定試探消除與動態路徑蒸餾的紅點清理核心模組。"""

    task_key = "red_dot_cleaner"
    category = "daily"
    display_name = "最佳路徑紅點消除（15大必檢5分鐘巡邏＋自動路徑蒸餾）"
    allow_decide_on_unknown = True

    def __init__(self, config: dict) -> None:
        super().__init__(config)
        self.max_depth: int = int(self.task_cfg.get("max_depth", 4))
        self.max_steps_per_run = int(self.task_cfg.get("max_steps", 96))
        self.max_probe_per_dot: int = int(self.task_cfg.get("max_probe_per_dot", 16))
        self.skip_world_intel: bool = bool(self.task_cfg.get("skip_world_intel", True))
        self.detector = HsvRedDotDetector(exclusion_zones=list(DEFAULT_EXCLUSION_ZONES))
        self._persistent_cooldown_until: Dict[Tuple[str, int, int], float] = {}
        self._cooldown_file: Optional[Path] = None
        self._optimal_store: Optional[OptimalPathStore] = None

    def _ensure_stores_loaded(self, fsm: GameStateMachine) -> None:
        root_dir = Path(getattr(fsm, "root_dir", Path(__file__).resolve().parents[2]))
        if self._optimal_store is None:
            self._optimal_store = OptimalPathStore(root_dir / "screen_graph" / "optimal_red_dot_paths.json")
            self._optimal_store.save()  # 確保預設 15 大規格表落地供離線版讀取
        if self._cooldown_file is None:
            self._cooldown_file = root_dir / "logs" / "red_dot_cooldown.json"
            try:
                if self._cooldown_file.exists():
                    raw = json.loads(self._cooldown_file.read_text(encoding="utf-8"))
                    now = time.time()
                    for k_str, exp_ts in raw.items():
                        ts = min(float(exp_ts), now + MAX_PATROL_COOLDOWN_SEC)
                        if ts > now:
                            parts = k_str.split(":")
                            if len(parts) == 3:
                                self._persistent_cooldown_until[(parts[0], int(parts[1]), int(parts[2]))] = ts
            except Exception:
                pass

    def _save_cooldown(self) -> None:
        if self._cooldown_file is None:
            return
        try:
            now = time.time()
            payload = {
                f"{k[0]}:{k[1]}:{k[2]}": round(min(ts, now + MAX_PATROL_COOLDOWN_SEC), 2)
                for k, ts in self._persistent_cooldown_until.items()
                if ts > now
            }
            self._cooldown_file.parent.mkdir(parents=True, exist_ok=True)
            self._cooldown_file.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
        except Exception:
            pass

    def on_start(self, fsm: GameStateMachine) -> None:
        self._ensure_stores_loaded(fsm)
        self.depth: int = 0
        self._active_max_depth: int = self.max_depth
        self.last_ref_xy: Tuple[int, int] = (620, 60)
        self.visited_by_key: Dict[str, List[Tuple[int, int]]] = {}
        self._unknown_visited: List[Tuple[int, int]] = []
        self._subscreen_claimed_pts: List[Tuple[int, int]] = []
        self.screen_entry_depth: Dict[str, int] = {"main_city": 0}

        # 單一紅點鎖定與路徑蒸餾追蹤狀態
        self._locked_city_dot: Optional[Tuple[int, int]] = None
        self._locked_dot_key: str = ""
        self._locked_dot_label: str = ""
        self._locked_dot_steps: int = 0
        self._locked_dot_reentries: int = 0
        self._locked_first_sub_dhash: str = ""
        self._locked_first_sub_checked: bool = False
        self._crystal_bubble_checked_this_run: bool = False
        self._ev_title_cache_digest: bytes = b""
        self._ev_title_cache_val: str = ""
        self._replay_queue: List[Dict[str, Any]] = []
        self._used_replay_on_locked: bool = False
        self._raw_trace: List[Dict[str, Any]] = []
        self._last_planned_step: Optional[Dict[str, Any]] = None

        # 各專用最佳路徑子狀態計數器
        self._pet_skill_idx: int = 0
        self._pet_skill_cast_ready: bool = False
        self._pet_went_beast_cage: bool = False
        self._pet_kennel_treasure_entered: bool = False
        self._pet_ally_treasure_checked: bool = False
        self._pet_adv_in_dispatch_popup: bool = False
        self._pet_adv_in_select_popup: bool = False
        self._pet_adv_dispatches: int = 0
        self._ally_share_tab_checked: bool = False
        self._shop_refreshes: int = 0
        self._shop_bought_pts: List[Tuple[int, int]] = []
        self._mystery_refreshes: int = 0
        self._mystery_shop_exhausted: bool = False
        self._mystery_scrolled: bool = False
        self._mystery_free_claims: int = 0
        self._chief_book_opened: bool = False
        self._chief_decrees_cast: int = 0
        self._chief_tried_books: List[Tuple[int, int]] = []
        self._crystal_super_done: bool = False
        self._crystal_refines: int = 0
        self._vip_streak_checked: bool = False
        self._vip_free_checked: bool = False
        self._vip_exhausted: bool = False
        self._entered_deal_shop_cart: bool = False
        self._cart_tabs_walked: int = 0
        self._entered_chief_profile: bool = False
        self._chief_profile_stage: int = 0
        self._sidebar_scrolled: bool = False
        self._jumped_warehouse_from_sb: bool = False
        self._jumped_dawn_island: bool = False
        self._dawn_taps: int = 0
        self._jumped_earth_core: bool = False
        self._earth_core_stage: int = 0
        self._jumped_travel_supply: bool = False
        self._travel_supply_stage: int = 0
        self._heroes_recruit_checked: bool = False
        self._heroes_drill_checked: bool = False
        self._drill_camp_stage: int = 0
        self._alliance_chest_gift_checked: bool = False
        self._alliance_chest_spoil_checked: bool = False
        self._alliance_chest_claims: int = 0

        self._pending_action_is_dive: bool = False
        self._pending_dive_from_main_city: bool = False
        self._pending_action_is_back: bool = False
        self._pending_action_is_claim: bool = False
        self._entered_from_top_right_event: bool = False
        self._tab_bar_swipes: int = 0
        self._content_scrolled: bool = False
        self._event_special_done: List[str] = []
        self._rewards_at_dive_start: int = 0
        self._max_dives: int = int(self.task_cfg.get("max_dives", 20))
        self.dives_count: int = 0
        self.dots_clicked: List[dict] = []
        self.dots_cleared_count: int = 0
        self.rewards_claimed: int = 0
        self.blacklist_blocks: int = 0

    def _reset_sub_handlers_for_new_dot(self) -> None:
        self._pet_skill_idx = 0
        self._pet_skill_cast_ready = False
        self._pet_went_beast_cage = False
        self._pet_kennel_treasure_entered = False
        self._pet_ally_treasure_checked = False
        self._pet_adv_in_dispatch_popup = False
        self._pet_adv_in_select_popup = False
        self._pet_adv_dispatches = 0
        self._ally_share_tab_checked = False
        self._shop_refreshes = 0
        self._shop_bought_pts.clear()
        self._mystery_refreshes = 0
        self._mystery_shop_exhausted = False
        self._mystery_scrolled = False
        self._mystery_free_claims = 0
        self._chief_book_opened = False
        self._chief_tried_books.clear()
        self._crystal_super_done = False
        self._crystal_refines = 0
        self._vip_streak_checked = False
        self._vip_free_checked = False
        self._vip_exhausted = False
        self._entered_deal_shop_cart = False
        self._cart_tabs_walked = 0
        self._entered_chief_profile = False
        self._chief_profile_stage = 0
        self._sidebar_scrolled = False
        self._jumped_earth_core = False
        self._earth_core_stage = 0
        self._jumped_travel_supply = False
        self._travel_supply_stage = 0
        self._heroes_recruit_checked = False
        self._heroes_drill_checked = False
        self._drill_camp_stage = 0
        self._alliance_chest_gift_checked = False
        self._alliance_chest_spoil_checked = False
        self._alliance_chest_claims = 0
        self._tab_bar_swipes = 0
        self._content_scrolled = False
        self._event_special_done.clear()
        self._subscreen_claimed_pts.clear()
        self._unknown_visited.clear()
        self._locked_first_sub_dhash = ""
        self._locked_first_sub_checked = False
        self._ev_title_cache_digest = b""
        self._ev_title_cache_val = ""

    def _cooldown_key(self, screen_id: str, pt: Tuple[int, int]) -> Tuple[str, int, int]:
        return (screen_id, int(pt[0]) // 28, int(pt[1]) // 28)

    def _filter_persistent_cooldown(
        self, screen_id: str, candidates: Iterable[RedDotCandidate]
    ) -> List[RedDotCandidate]:
        if not screen_id or screen_id == "unknown":
            return list(candidates)
        now = time.time()
        expired_keys = [k for k, ts in self._persistent_cooldown_until.items() if ts <= now]
        for k in expired_keys:
            self._persistent_cooldown_until.pop(k, None)

        kept: List[RedDotCandidate] = []
        for c in candidates:
            if self._cooldown_key(screen_id, c.center) in self._persistent_cooldown_until:
                continue
            kept.append(c)
        return kept

    def _screen_exclusions(self, screen_id: str) -> List[Tuple[int, int, int, int]]:
        ex: List[Tuple[int, int, int, int]] = []
        if screen_id == "main_city":
            ex.extend(MAIN_CITY_PACK_ZONES)
            if self.skip_world_intel:
                # P1-2 修復：僅排除右下野外按鈕 (590,1156,130,124)，不再把左下「每日任務卷軸 (66,1029)」一併誤殺！
                ex.append((590, 1156, 130, 124))
        elif screen_id == "left_sidebar":
            # 嚴格只允許掃描左側面板內的藍色六角箭頭與綠勾按鈕帶 (x=345..442, y=295..875，完整涵蓋倉庫補給／裝備鍛爐／遊歷補給！)
            ex.extend(
                [
                    (0, 0, 345, 1280),
                    (442, 0, 278, 1280),
                    (0, 0, 720, 295),
                    (0, 875, 720, 405),
                ]
            )
        elif screen_id == "alliance_menu":
            # 嚴格避開聯盟戰爭集結、據點爭奪報名與純瀏覽聯盟商店
            ex.extend(
                [
                    (14, 595, 348, 140),
                    (34, 880, 330, 110),
                    (370, 745, 335, 110),
                ]
            )
        elif screen_id == "vip_screen":
            # 避開下方付費「統帥尊享禮包 ¥328」常駐紅點
            ex.append((0, 855, 720, 425))
        return ex

    _BLUE_DIA_LO = np.array([94, 115, 140], dtype=np.uint8)
    _BLUE_DIA_HI = np.array([112, 255, 255], dtype=np.uint8)

    @classmethod
    def _count_blue_diamond_pixels(cls, bgr_patch: np.ndarray) -> int:
        if bgr_patch is None or bgr_patch.size == 0:
            return 0
        hsv = cv2.cvtColor(bgr_patch, cv2.COLOR_BGR2HSV)
        return cv2.countNonZero(cv2.inRange(hsv, cls._BLUE_DIA_LO, cls._BLUE_DIA_HI))

    @classmethod
    def _has_blue_diamond_pixels(cls, bgr_patch: np.ndarray) -> bool:
        """v6.57 Benchmark AX1b：OpenCV 4.10 原生短路 cv2.hasNonZero 取代 countNonZero == 0（中大遮罩快 4.87x、0 誤差）。"""
        if bgr_patch is None or bgr_patch.size == 0:
            return False
        hsv = cv2.cvtColor(bgr_patch, cv2.COLOR_BGR2HSV)
        return bool(cv2.hasNonZero(cv2.inRange(hsv, cls._BLUE_DIA_LO, cls._BLUE_DIA_HI)))

    @staticmethod
    def _is_orange_paid_button(patch: np.ndarray) -> bool:
        """嚴格辨識橘黃色課金／付費通行證誘點鈕（v6.24 Benchmark Q2b：單次 cv2.mean 提速 4.11x、0/114 差異），絕不可點擊！"""
        if patch is None or patch.size == 0:
            return False
        b_m, g_m, r_m, _ = cv2.mean(patch)
        return (r_m > g_m + 28.0) and (r_m > b_m + 75.0)

    def _find_subscreen_free_claim(self, frame: np.ndarray) -> Optional[Tuple[Tuple[int, int], Tuple[int, int, int, int], str]]:
        """v5 極速子頁免費領獎偵測：
        1. 底部大綠「一鍵領取／全部領取」超車通道（先掃 1 顆底部寬綠鈕，命中直接跳過上半頁多筆 OCR）。
        2. 藍鑽／橘色課金鈕／白字筆畫閘門預篩 ＋ 單次批次 `read_batch_single_line()`（12 次推理壓成 1 次）。
        3. 所有候選仍強制通過文字與鄰域黑名單雙重安全閘門（像素指紋快取零重算、零安全折扣）。
        """
        assert self.fsm is not None
        fh, fw = frame.shape[:2]

        # 超車通道：先檢查底部區域 (120, 1020, 480, 245) 有無寬型鮮綠「一鍵領取／全部領取」大按鈕
        if not self._entered_deal_shop_cart:
            bot_boxes = self.fsm.ocr.find_colorful_button_boxes(frame, (120, 1020, 480, 245))
            green_batch_boxes: List[Tuple[int, int, int, int]] = []
            for bx, by, bw, bh in bot_boxes[:3]:
                if bw < 145 or bh < 32:
                    continue
                cx, cy = bx + bw // 2, by + bh // 2
                if any((cx - px) ** 2 + (cy - py) ** 2 <= 34 * 34 for px, py in self._subscreen_claimed_pts):
                    continue
                patch = frame[by : by + bh, bx : bx + bw]
                # v6.55 實圖熱修 (202237_229)：藍鑽檢查改採按鈕內核（內縮 10x12px 避開圓角外深藍卡片底色，實測綠領鈕 1504->0、真實藍鑽 1242->1242 零漏攔！）
                dia_core = patch[10:-10, 12:-12] if (bh >= 36 and bw >= 48) else patch
                if self._count_blue_diamond_pixels(dia_core) > 12 or self._is_orange_paid_button(patch):
                    continue
                g_ratio = fast_color_excess_ratio(patch, 1, 2, 25, 120)
                if g_ratio >= 0.24 and self.fsm.ocr.has_bright_text_pixels(patch):
                    green_batch_boxes.append((bx, by, bw, bh))
            if green_batch_boxes:
                b_res_list = self.fsm.ocr.read_batch_single_line(frame, green_batch_boxes, min_conf=0.60)
                for (bx, by, bw, bh), res_txt in zip(green_batch_boxes, b_res_list):
                    raw = res_txt.text.strip()
                    if not raw:
                        continue
                    nt = self.fsm.ocr.normalize_zh(raw)
                    if any(bad in nt for bad in _FORBIDDEN_CLAIM_SUBSTR) or any(bad in raw.lower() for bad in ("nt$", "usd", "$", "¥")):
                        continue
                    if ("一键领取" in nt) or ("全部领取" in nt):
                        blocked, _ = self.fsm.ocr.check_text_blacklisted(raw)
                        if blocked:
                            continue
                        exp_roi = (
                            max(0, bx - 40),
                            max(0, by - 32),
                            min(fw - max(0, bx - 40), bw + 80),
                            min(fh - max(0, by - 32), bh + 64),
                        )
                        nb_blocked, _, _ = self.fsm.ocr.check_blacklist_in_roi(frame, exp_roi)
                        if not nb_blocked:
                            return (bx + bw // 2, by + bh // 2), exp_roi, raw

        btn_boxes = self.fsm.ocr.find_colorful_button_boxes(frame, (20, 130, 680, 1135))
        if not btn_boxes:
            return None

        # 先跑全部零成本視覺濾網（藍鑽、橘色課金、白字筆畫閘門），再一次送批次 OCR！
        filtered_boxes: List[Tuple[int, int, int, int]] = []
        for bx, by, bw, bh in btn_boxes[:12]:
            cx, cy = bx + bw // 2, by + bh // 2
            if self._entered_deal_shop_cart and cy >= 600:
                continue
            if any((cx - px) ** 2 + (cy - py) ** 2 <= 34 * 34 for px, py in self._subscreen_claimed_pts):
                continue
            patch = frame[by : by + bh, bx : bx + bw]
            # v6.55 實圖熱修 (202237_229)：按鈕內核藍鑽檢查避開外圍深藍卡片圓角底色，解鎖特惠周卡等深藍底免費綠色「領取」按鈕！
            dia_core = patch[10:-10, 12:-12] if (bh >= 36 and bw >= 48) else patch
            if self._count_blue_diamond_pixels(dia_core) > 14:
                continue
            if self._is_orange_paid_button(patch):
                continue
            if not self.fsm.ocr.has_bright_text_pixels(patch):
                continue
            filtered_boxes.append((bx, by, bw, bh))

        if not filtered_boxes:
            return None

        batch_texts = self.fsm.ocr.read_batch_single_line(frame, filtered_boxes, min_conf=0.58)
        hits: List[Tuple[int, Tuple[int, int], Tuple[int, int, int, int], str]] = []
        for (bx, by, bw, bh), res_txt in zip(filtered_boxes, batch_texts):
            raw = res_txt.text.strip()
            if not raw:
                continue
            nt = self.fsm.ocr.normalize_zh(raw)
            if any(bad in nt for bad in _FORBIDDEN_CLAIM_SUBSTR) or any(bad in raw.lower() for bad in ("nt$", "usd", "$", "¥")):
                continue

            is_batch = ("一键领取" in nt) or ("全部领取" in nt)
            is_match = is_batch or (nt in _SAFE_CLAIM_EXACT) or ("免费领取" in nt)
            if not is_match and "领取" in nt and len(nt) <= 4:
                is_match = True
            if not is_match:
                continue

            blocked, _ = self.fsm.ocr.check_text_blacklisted(raw)
            if blocked:
                continue

            exp_roi = (
                max(0, bx - 40),
                max(0, by - 32),
                min(fw - max(0, bx - 40), bw + 80),
                min(fh - max(0, by - 32), bh + 64),
            )
            nb_blocked, _, _ = self.fsm.ocr.check_blacklist_in_roi(frame, exp_roi)
            if nb_blocked:
                continue

            cx, cy = bx + bw // 2, by + bh // 2
            prio = 0 if is_batch else 1
            hits.append((prio, (cx, cy), exp_roi, raw))

        if not hits:
            return None
        # v6.56 實圖熱修 (202237_229)：若頁面橫幅為「特惠周卡／定制礼包」（需先付費選擇禮包才可領的綠鈕），
        # 一律略過不點（避免每 5 分鐘連點 2 次假失敗並觸發 3 連敗防呆），同時保留超值活動內其餘免費分頁與火晶深度探秘！
        pack_banner = self.fsm.ocr.normalize_zh(
            self.fsm.ocr.read_roi_text(frame, (20, 260, 240, 68), single_line=True, allow_det_fallback=False).text
        )
        if any(pk in pack_banner for pk in ("特惠周卡", "定制礼包", "自选礼包")):
            return None
        hits.sort(key=lambda item: (item[0], -item[1][1]))
        _, best_xy, best_roi, best_raw = hits[0]
        return best_xy, best_roi, best_raw

    # -------------------- 專用最佳路徑處理器（15 大截圖零試探直解） --------------------

    def _decide_optimal_subscreen(self, obs: ScreenObservation) -> Optional[ActionPlan]:
        assert self.fsm is not None
        frame = obs.snapshot.frame
        scr = obs.screen_id

        # [#10~#12] 煉晶實驗室：每日 5 折超級提煉 1 次 (524, 1166) ＋ 普通資源提煉 (360, 659)
        if scr == "crystal_lab_screen":
            if not self._crystal_super_done and self.fsm.matcher.match_one(frame, "badge_crystal_50off").matched:
                self._crystal_super_done = True
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_crystal_super_once",
                    verify_roi=(200, 760, 480, 460),
                    reason="[最佳路徑 #12] 煉晶實驗室「-50% 每日特惠」執行超級提煉1次",
                    check_blacklist=False,
                )
            if self._crystal_refines < 10:
                rem_txt = self.fsm.ocr.read_roi_text(frame, (220, 560, 260, 52), single_line=True).text.strip()
                b_patch = frame[624:694, 240:480]
                blue_r = fast_color_excess_ratio(b_patch, 0, 2, 35, 150)
                is_zero = ("：0" in rem_txt or ":0" in rem_txt or (rem_txt.endswith("0") and "10" not in rem_txt))
                if blue_r >= 0.25 and not is_zero:
                    self._crystal_refines += 1
                    self._pending_action_is_claim = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(360, 659),
                        verify_roi=(200, 240, 320, 470),
                        poll_timeout_sec=0.65,
                        reason=f"[最佳路徑 #11] 煉晶實驗室普通資源「提煉」({rem_txt})",
                        check_blacklist=False,
                    )
            self._pending_action_is_back = True
            return ActionPlan(kind="back", expected_screen="main_city", reason="煉晶實驗室提煉完畢，返回主城", check_blacklist=False)

        # [#02] 律令所（領主指令）：偵測就緒書本紅點 -> 點開書本 -> 藍鈕頒布 (360, 923)
        if scr == "chief_order_screen":
            self._chief_book_opened = False
            # v6.51 Benchmark AR1c：6 書本局部槽位裁切＋精確 BGR2HSV＋TLS 緩衝區（1,502.40->252.37ms 快 5.95x、262,144 色 0 漂移）
            co_buf = getattr(_PET_HSV_TLS, "co_buf", None)
            if co_buf is None:
                co_buf = (
                    np.empty((128, 130, 3), dtype=np.uint8),
                    np.empty((128, 130), dtype=np.uint8),
                    np.empty((128, 130), dtype=np.uint8),
                )
                _PET_HSV_TLS.co_buf = co_buf
            co_hsv_big, co_m1_big, co_m2_big = co_buf
            fh_co, fw_co = frame.shape[:2]
            bdots: List[Tuple[int, int]] = []
            for sx, sy, sw, sh in _CO_SLOTS:
                if sy + sh > fh_co or sx + sw > fw_co:
                    continue
                shsv = co_hsv_big[:sh, :sw]
                rm1 = co_m1_big[:sh, :sw]
                rm2 = co_m2_big[:sh, :sw]
                cv2.cvtColor(frame[sy : sy + sh, sx : sx + sw], cv2.COLOR_BGR2HSV, dst=shsv)
                cv2.inRange(shsv, _CO_R1_LO, _CO_R1_HI, dst=rm1)
                cv2.inRange(shsv, _CO_R2_LO, _CO_R2_HI, dst=rm2)
                cv2.bitwise_or(rm1, rm2, dst=rm1)
                if cv2.countNonZero(rm1) < 75:
                    continue
                cnts, _ = cv2.findContours(rm1, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                for c in cnts:
                    if 75 <= cv2.contourArea(c) <= 450:
                        x, y, w, h = cv2.boundingRect(c)
                        cx, cy = sx + x + w // 2, sy + y + h // 2
                        if ((265 <= cx <= 325) or (540 <= cx <= 600)) and ((210 <= cy <= 265) or (530 <= cy <= 588) or (855 <= cy <= 912)):
                            bdots.append((cx, cy))
            if bdots and self._chief_decrees_cast < 6:
                # v6.8 過濾本輪已點過仍未開出頒布頁的書本，徹底杜絕同書本 (572,236) 連點 6 次空轉！
                fresh_books = [
                    p for p in bdots
                    if all((p[0] - tx) ** 2 + (p[1] - ty) ** 2 > 45 * 45 for tx, ty in self._chief_tried_books)
                ]
                if fresh_books:
                    # 優先頒布「立即生產 (右上)」->「高效工作／節日狂歡 (下排)」->「加速建造／緊急動員」
                    fresh_books.sort(key=lambda p: (0 if (p[0] > 450 and p[1] < 320) else 1, -p[1], -p[0]))
                    dx, dy = fresh_books[0]
                    self._chief_tried_books.append((dx, dy))
                    self._chief_book_opened = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(dx - 82, dy + 108),
                        verify_roi=(140, 200, 440, 820),
                        poll_timeout_sec=2.6,
                        reason=f"[最佳路徑 #02] 點開就緒政令書本 {fresh_books[0]}（v6.66 延至 2.6s 消除翻書假逾時）",
                        check_blacklist=False,
                    )
            self._pending_action_is_back = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(44, 36),
                expected_screen="main_city",
                poll_timeout_sec=3.0,
                reason="所有就緒領主指令已頒布完畢，點左上「←」(44,36) 返回主城（v6.66 居中對齊＋延至 3.0s）",
                check_blacklist=False,
            )

        # 若剛點開領主指令單本書頁（背景非書架標題，出現藍色頒布鈕或紅色印章）
        if self._chief_book_opened and scr == "unknown":
            bp = frame[884:963, 215:505]
            blue_r = fast_color_excess_ratio(bp, 0, 2, 35, 150)
            if blue_r >= 0.25 and not self._has_blue_diamond_pixels(bp):
                self._chief_decrees_cast += 1
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 923),
                    verify_roi=(160, 500, 400, 520),
                    reason="[最佳路徑 #02] 點擊政令書頁藍色「頒布」按鈕（僅耗滿意度，零鑽石）",
                    check_blacklist=False,
                )
            self._chief_book_opened = False
            return ActionPlan(
                kind="tap_xy",
                target_xy=(44, 36),
                verify_roi=(100, 200, 520, 820),
                poll_timeout_sec=2.8,
                reason="點擊左上「←」(44,36) 關閉政令書頁返回書架／主城（v6.68 修正 Android BACK 在書頁無效假逾時）",
                check_blacklist=False,
            )

        # [#01] 寵物技能彈窗 + 獸欄尋寶 + 完成寶箱 + 聯盟寶藏
        if scr == "pet_skill_popup":
            if self._pet_skill_cast_ready:
                self._pet_skill_cast_ready = False
                cboxes = self.fsm.ocr.find_colorful_button_boxes(frame, (190, 990, 340, 165))
                if cboxes:
                    bx, by, bw, bh = cboxes[0]
                    txt = self.fsm.ocr.normalize_zh(
                        self.fsm.ocr.read_roi_text(frame, (bx, by, bw, bh), single_line=True, allow_det_fallback=False).text
                    )
                    if "使用" in txt and "钻石" not in txt:
                        self._pending_action_is_claim = True
                        return ActionPlan(
                            kind="tap_xy",
                            target_xy=(bx + bw // 2, by + bh // 2),
                            verify_roi=(160, 560, 400, 620),
                            reason="[最佳路徑 #01] 施放和平內政寵物技能「使用」",
                            check_blacklist=False,
                        )
            # v6.7/v6.50 Benchmark AQ2a：預配置常數＋TLS 緩衝區＋互斥 r1+r2 countNonZero（1,835.75->1,078.92ms 快 1.70x、0/8 誤差）
            pet_bufs = getattr(_PET_HSV_TLS, "bufs", None)
            while self._pet_skill_idx < len(_PEACEFUL_PET_SKILL_PTS):
                sx, sy = _PEACEFUL_PET_SKILL_PTS[self._pet_skill_idx]
                self._pet_skill_idx += 1
                mid = frame[max(0, sy - 18) : sy + 18, max(0, sx - 44) : sx + 44]
                if mid.size == 0:
                    continue
                mh_m, mw_m = mid.shape[:2]
                if pet_bufs is None or pet_bufs[0].shape[:2] != (mh_m, mw_m):
                    pet_bufs = (np.empty((mh_m, mw_m, 3), dtype=np.uint8), np.empty((mh_m, mw_m), dtype=np.uint8))
                    _PET_HSV_TLS.bufs = pet_bufs
                mhsv, mmask = pet_bufs
                cv2.cvtColor(mid, cv2.COLOR_BGR2HSV, dst=mhsv)
                v_mid = float(cv2.mean(mhsv)[2])
                cv2.inRange(mhsv, _PET_DARK_LO, _PET_DARK_HI, dst=mmask)
                dark_r = float(cv2.countNonZero(mmask)) / float(mh_m * mw_m)
                cv2.inRange(mhsv, _PET_R1_LO, _PET_R1_HI, dst=mmask)
                red_px = cv2.countNonZero(mmask)
                cv2.inRange(mhsv, _PET_R2_LO, _PET_R2_HI, dst=mmask)
                red_px += cv2.countNonZero(mmask)
                cv2.inRange(mhsv, _PET_G_LO, _PET_G_HI, dst=mmask)
                grn_px = cv2.countNonZero(mmask)
                if red_px >= 90 or grn_px >= 65 or dark_r >= 0.45 or v_mid < 112.0:
                    continue
                self._pet_skill_cast_ready = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(sx, sy),
                    verify_roi=(60, 560, 600, 560),
                    poll_timeout_sec=0.65,
                    reason=f"[最佳路徑 #01] 點擊就緒之第 {self._pet_skill_idx}/5 個綠錘和平內政寵物技能 {sx,sy} (V={v_mid:.0f}, red={red_px}, grn={grn_px})",
                    check_blacklist=False,
                )
            if not self._pet_went_beast_cage:
                self._pet_went_beast_cage = True
                self._pending_action_is_dive = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(625, 1192),
                    verify_roi=(0, 80, 720, 1120),
                    poll_timeout_sec=2.8,
                    reason="[最佳路徑 #01] 內政技能檢查完畢，點擊右下「前往獸欄」(625,1192) 檢查寵物尋寶紅點（v6.28 延長轉場 2.8s 等 3D 獸欄完整載入）",
                    check_blacklist=False,
                )
            self._pending_action_is_back = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(665, 150),
                verify_roi=(40, 120, 640, 960),
                poll_timeout_sec=2.4,
                reason="寵物技能與獸欄已巡檢完畢，點擊彈窗右上 X (665,150) 安全關閉彈窗（v6.28 改 verify_roi 驗收，消除 24x 假失敗）",
                check_blacklist=False,
            )

        # v6.48 實圖熱修 (134129_740 / 134304_383)：攔截「洗炼提醒／免費商品未購買／未保存配置」等攔截 Android BACK 的居中系統確認彈窗，
        # 第 1 步立即點安全按鈕脫困，徹底杜絕 32 分鐘 254 次未知畫面卡死與強制重啟！
        if scr == "unknown":
            prompt_kind = self.fsm._classify_prompt_confirm_dialog(frame)
            if prompt_kind == "pet_refine_prompt":
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(208, 788),
                    verify_roi=(80, 410, 560, 430),
                    poll_timeout_sec=1.6,
                    reason="[v6.48 洗煉提醒秒關] 偵測到「洗炼提醒」居中確認彈窗（攔截 BACK），立即點左側橘色「取消」(208,788) 零消耗脫困",
                    check_blacklist=False,
                )
            if prompt_kind == "mystery_free_item":
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(208, 788),
                    verify_roi=(80, 410, 560, 430),
                    poll_timeout_sec=1.6,
                    reason="[v6.48 提示窗秒關] 偵測到「免費商品未購買」確認彈窗，點左側橘色「取消」(208,788) 安全關閉",
                    check_blacklist=False,
                )
            if prompt_kind == "unsaved_exit":
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(512, 788),
                    verify_roi=(80, 410, 560, 430),
                    poll_timeout_sec=1.6,
                    reason="[v6.48 提示窗秒關] 偵測到「未保存防守小隊配置」確認彈窗，點右側藍色「確定」(512,788) 棄改脫困",
                    check_blacklist=False,
                )

        # v6.33 實圖修復 (224417_061，根除 56 次獸欄乒乓迴圈)：
        # 進入 3D 獸欄 (scr=='unknown') 且已巡檢完 pet_skill_popup 時，右下橘色「尋寶」有紅點才進 pet_adventure_screen，
        # 否則絕不再誤點左下不可施放的「技能」紅點 (112,1171)，直接點左上「←」(42,40) 1 步直回主城！
        # v6.42 強化防穿透：確認 main_city 尚未浮現才點左上「←」(42,40)，杜絕轉場末幀誤擊主城領主頭像進 chief_profile_screen
        if scr == "unknown" and self._pet_went_beast_cage and not self.fsm.matcher.matches_screen(frame, "main_city"):
            orange_map_ratio = fast_color_excess_ratio(frame[1135:1230, 525:670], 2, 0, 55, 150)
            if orange_map_ratio >= 0.45:
                tr_lbl = self.fsm.ocr.normalize_zh(
                    self.fsm.ocr.read_roi_text(frame, (545, 1195, 110, 42), single_line=True, allow_det_fallback=False).text
                )
                if "寻宝" in tr_lbl:
                    if not self._pet_kennel_treasure_entered and has_red_badge(frame, (640, 1105, 58, 52), min_pixels=8):
                        self._pet_kennel_treasure_entered = True
                        self._pending_action_is_dive = True
                        return ActionPlan(
                            kind="tap_xy",
                            target_xy=(595, 1185),
                            expected_screen="pet_adventure_screen",
                            poll_timeout_sec=2.6,
                            reason="[v6.33 獸欄直達] 偵測到右下橘色「尋寶」右上角紅點，直接進入寵物尋寶地圖",
                            check_blacklist=False,
                        )
                    self._pending_action_is_back = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(42, 40),
                        expected_screen="main_city",
                        poll_timeout_sec=2.8,
                        reason="[v6.42 獸欄秒退] 寵物技能與尋寶已巡完，略過左下技能殘留紅點並點左上「←」(42,40) 1 步直回主城（防穿透領主頭像）",
                        check_blacklist=False,
                    )

        if scr == "pet_chest_done_popup":
            self._pending_action_is_claim = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(360, 650),
                verify_roi=(180, 420, 360, 460),
                reason="[最佳路徑 #01] 點擊寵物尋寶完成之中央發光寶箱領取獎勵",
                check_blacklist=False,
            )

        if scr == "ally_treasure_popup":
            # 優先點擊底部綠色「一鍵領取」(實測精準座標 (360, 1085)，覆蓋 1030..1140)
            g_ratio = fast_color_excess_ratio(frame[1035:1135, 200:520], 1, 2, 30, 130)
            if g_ratio >= 0.22:
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 1085),
                    verify_roi=(60, 260, 600, 860),
                    reason="[最佳路徑 #01] 點擊聯盟寶藏底部綠色「一鍵領取」(360,1085) 領取盟友寶箱",
                    check_blacklist=False,
                )
            # v6.48 實圖熱修 (134508_235)：先判別「我的分享」白底分頁是否已啟用 (227.4 vs 150.4)，避免重複點已選中分頁造成假失敗，
            # 並直接偵測清單中亮藍色「分享」免費鈕 (blue_ratio>=0.45) 執行寶藏分享消紅點！
            left_tab_active = fast_gray_mean(frame[205:260, 80:300]) > (fast_gray_mean(frame[205:260, 410:630]) + 30.0)
            if not left_tab_active and not self._ally_share_tab_checked and has_red_badge(frame, (280, 185, 70, 55), min_pixels=8):
                self._ally_share_tab_checked = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(215, 232),
                    verify_roi=(60, 180, 600, 920),
                    reason="[最佳路徑 #01] 切換至聯盟寶藏「我的分享」(215,232) 檢查寶藏分享",
                    check_blacklist=False,
                )
            if left_tab_active:
                self._ally_share_tab_checked = True
                for row_y0, row_y1 in ((310, 380), (445, 515)):
                    if fast_color_excess_ratio(frame[row_y0:row_y1, 495:650], 0, 2, 40, 150) >= 0.45:
                        btn_cy = (row_y0 + row_y1) // 2
                        cxy = (572, btn_cy)
                        if all((cxy[0] - px) ** 2 + (cxy[1] - py) ** 2 > 28 * 28 for px, py in self._subscreen_claimed_pts):
                            rtxt = self.fsm.ocr.normalize_zh(
                                self.fsm.ocr.read_roi_text(frame, (490, row_y0 - 5, 168, 80), single_line=True, allow_det_fallback=False).text
                            )
                            if "分享" in rtxt and not any(bad in rtxt for bad in ("钻石", "购买", "充值", "¥", "$")):
                                self._subscreen_claimed_pts.append(cxy)
                                self._pending_action_is_claim = True
                                return ActionPlan(
                                    kind="tap_xy",
                                    target_xy=cxy,
                                    verify_roi=(480, row_y0 - 15, 190, 100),
                                    poll_timeout_sec=1.8,
                                    reason=f"[v6.48 聯盟寶藏] 點擊「我的分享」免費藍色「分享」鈕 {cxy} 消除紅點",
                                    check_blacklist=False,
                                )
            claim_hit = self._find_subscreen_free_claim(frame)
            if claim_hit is not None:
                cxy, eroi, rtxt = claim_hit
                self._subscreen_claimed_pts.append(cxy)
                self._pending_action_is_claim = True
                return ActionPlan(kind="tap_xy", target_xy=cxy, blacklist_roi=eroi, reason=f"[聯盟寶藏] 點擊「{rtxt}」", check_blacklist=True)
            return ActionPlan(kind="back", expected_screen="pet_adventure_screen", reason="聯盟寶藏領取完畢，關閉彈窗", check_blacklist=False)

        # [#01] 寵物尋寶兩階段派遣彈窗（點擊藍色「尋寶派遣」(360,1050) -> 點擊「開始尋寶 10罐頭」(360,1005) -> 關閉尋寶中彈窗）
        if self._pet_adv_in_select_popup and scr == "unknown":
            self._pet_adv_in_select_popup = False
            sel_bt = self.fsm.ocr.normalize_zh(
                self.fsm.ocr.read_roi_text(frame, (210, 955, 300, 100), single_line=False).text
            )
            if ("开始" in sel_bt or "寻宝" in sel_bt) and "钻石" not in sel_bt:
                self._pet_adv_dispatches += 1
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 1005),
                    verify_roi=(120, 220, 480, 860),
                    poll_timeout_sec=2.2,
                    reason="[最佳路徑 #01] 點擊「開始尋寶 (10 罐頭，零鑽石)」(360,1005) 派出寵物",
                    check_blacklist=False,
                )
            return ActionPlan(kind="back", reason="關閉寵物選角彈窗返回地圖", check_blacklist=False)

        if self._pet_adv_in_dispatch_popup and scr == "unknown":
            self._pet_adv_in_dispatch_popup = False
            bt = self.fsm.ocr.normalize_zh(
                self.fsm.ocr.read_roi_text(frame, (200, 995, 320, 105), single_line=False).text
            )
            if ("派遣" in bt or "寻宝" in bt) and "钻石" not in bt:
                self._pet_adv_in_select_popup = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 1050),
                    verify_roi=(120, 220, 480, 860),
                    poll_timeout_sec=2.2,
                    reason="[最佳路徑 #01] 點擊藍色「尋寶派遣」(360,1050) 開啟選寵清單（v6.42 延長等待 2.2s 消除假逾時）",
                    check_blacklist=False,
                )
            return ActionPlan(kind="back", expected_screen="pet_adventure_screen", reason="該寶箱已在尋寶中，返回尋寶地圖", check_blacklist=False)

        if scr == "pet_adventure_screen":
            # v6.51 Benchmark AR2b：合併單次 970x685 BGR2HSV（TLS 緩衝區免配置）供綠勾與白框共用，
            # 並以 cv2.threshold+countNonZero 與 cv2.mean 取代 NumPy 灰階/3通道均值（1,517.92->847.08ms 快 1.79x、0/8 差異）
            pa_buf = getattr(_PET_HSV_TLS, "pa_buf", None)
            if pa_buf is None:
                pa_buf = (
                    np.empty((970, 685, 3), dtype=np.uint8),
                    np.empty((970, 675), dtype=np.uint8),
                    np.empty((970, 680), dtype=np.uint8),
                )
                _PET_HSV_TLS.pa_buf = pa_buf
            ahsv_all, agreen, wh_mask = pa_buf
            cv2.cvtColor(frame[180:1150, 20:705], cv2.COLOR_BGR2HSV, dst=ahsv_all)
            # 1) 搜尋地圖上綠勾完成寶箱 -> 點擊寶箱本體中心 (gx - 48, gy + 45)
            cv2.inRange(ahsv_all[:, 10:], _PA_GREEN_LO, _PA_GREEN_HI, dst=agreen)
            gpts: List[Tuple[int, int]] = []
            if cv2.countNonZero(agreen) >= 75:
                cnts, _ = cv2.findContours(agreen, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                for c in cnts:
                    if 75 <= cv2.contourArea(c) <= 1500:
                        x, y, w, h = cv2.boundingRect(c)
                        gpts.append((30 + x + w // 2, 180 + y + h // 2))
            if gpts:
                gx, gy = gpts[0]
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(max(60, gx - 48), min(1100, gy + 45)),
                    expected_screen="pet_chest_done_popup",
                    reason=f"[最佳路徑 #01] 點擊寵物尋寶綠勾完成寶箱 ({gx},{gy})",
                    check_blacklist=False,
                )
            # 2) 檢查右下角「聯盟寶藏」紅點 (635..715, 1125..1205)
            if not self._pet_ally_treasure_checked and has_red_badge(frame, (635, 1125, 80, 75), min_pixels=8):
                self._pet_ally_treasure_checked = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(660, 1185),
                    expected_screen="ally_treasure_popup",
                    reason="[最佳路徑 #01] 點擊寵物尋寶右下「聯盟寶藏」紅點",
                    check_blacklist=False,
                )
            # 3) 若「今日剩餘尋寶次數 > 0」，依橘 > 紫 > 藍優先點擊地圖上待派遣寶箱（v6.23 修正 ROI y=100..158 完整涵蓋數字不被腰斬！）
            rem_adv = self.fsm.ocr.read_roi_text(frame, (190, 100, 345, 58), single_line=True).text.strip()
            has_rem_adv = self._pet_adv_dispatches < 4 and not (
                "：0" in rem_adv or ":0" in rem_adv or (rem_adv.endswith("0") and "10" not in rem_adv)
            )
            if has_rem_adv:
                visited_pa = self.visited_by_key.setdefault("scr:pet_adv_nodes", [])
                cv2.inRange(ahsv_all[:, :680], _PA_WHITE_LO, _PA_WHITE_HI, dst=wh_mask)
                nodes: List[Tuple[int, int, int]] = []
                if cv2.countNonZero(wh_mask) >= 78:
                    cnts_w, _ = cv2.findContours(wh_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                    for cw in cnts_w:
                        wx, wy, ww, wh_h = cv2.boundingRect(cw)
                        if 78 <= ww <= 175 and 78 <= wh_h <= 195:
                            nx, ny = 20 + wx + ww // 2, 180 + wy + wh_h // 2
                            if any((nx - vx) ** 2 + (ny - vy) ** 2 <= 58 * 58 for vx, vy in visited_pa):
                                continue
                            # v6.42 實圖修復 (074242_603)：略過下方已有深灰倒數膠囊（如 02:11:52）之派遣中尋寶點（實測 dark_ratio 0.591 vs 0.000）
                            pill = frame[max(0, ny + 75) : min(1280, ny + 115), max(0, nx - 65) : min(720, nx + 65)]
                            if pill.size > 0:
                                pgray = cv2.cvtColor(pill, cv2.COLOR_BGR2GRAY)
                                cv2.threshold(pgray, 104, 255, cv2.THRESH_BINARY_INV, dst=pgray)
                                if float(cv2.countNonZero(pgray)) / float(pgray.size) >= 0.30:
                                    visited_pa.append((nx, ny))
                                    continue
                            ring = frame[max(0, ny - 35) : min(1280, ny + 35), max(0, nx - 35) : min(720, nx + 35)]
                            b_m, g_m, r_m, _ = cv2.mean(ring)
                            prio = 0 if (r_m > b_m + 35) else (1 if (r_m > g_m + 10 and b_m > g_m + 10) else 2)
                            nodes.append((prio, nx, ny))
                    nodes.sort()
                if nodes:
                    _, nx, ny = nodes[0]
                    visited_pa.append((nx, ny))
                    self._pet_adv_in_dispatch_popup = True
                    self._pending_action_is_dive = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(nx, ny),
                        verify_roi=(200, 995, 320, 105),
                        poll_timeout_sec=2.2,
                        reason=f"[最佳路徑 #01] 依稀有度優先點擊待派遣寵物尋寶點 ({nx},{ny}) ({rem_adv})（v6.42 鎖定底部派遣鈕驗收防光束誤觸早退）",
                        check_blacklist=False,
                    )
            self._pending_action_is_back = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(48, 44),
                verify_roi=(120, 12, 320, 62),
                poll_timeout_sec=2.6,
                reason="寵物尋寶與聯盟寶藏均已處理完畢，點左上「←」(48,44) 返回上一層（v6.42 鎖定「宠物寻宝」頂欄消失防連擊穿透領主頭像）",
                check_blacklist=False,
            )

        # [#05] 商店 -> 游蕩商人（零鑽石普通資源採購＋免費刷新）＋ 神秘商店（免費刷新）
        if scr == "nomadic_shop_screen":
            # v6.51 Benchmark AR3b：直接裁切商品區 frame[400:1030,20:700] 轉 HSV＋TLS dst= 並做 countNonZero 早退（757.65->523.73ms 快 1.45x、0/8 差異）
            shop_buf = getattr(_PET_HSV_TLS, "shop_buf", None)
            if shop_buf is None:
                shop_buf = (np.empty((630, 680, 3), dtype=np.uint8), np.empty((630, 680), dtype=np.uint8))
                _PET_HSV_TLS.shop_buf = shop_buf
            sh_hsv, swhite = shop_buf
            cv2.cvtColor(frame[400:1030, 20:700], cv2.COLOR_BGR2HSV, dst=sh_hsv)
            cv2.inRange(sh_hsv, _SHOP_WHITE_LO, _SHOP_WHITE_HI, dst=swhite)
            safe_buys: List[Tuple[int, int, Tuple[int, int, int, int]]] = []
            if cv2.countNonZero(swhite) >= 150:
                cnts, _ = cv2.findContours(swhite, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                for c in cnts:
                    x, y, w, h = cv2.boundingRect(c)
                    if w >= 150 and 35 <= h <= 62:
                        bx, by = 20 + x, 400 + y
                        pt_c = (bx + w // 2, by + h // 2)
                        if any((pt_c[0] - px) ** 2 + (pt_c[1] - py) ** 2 <= 36 * 36 for px, py in self._shop_bought_pts):
                            continue
                        dia_px = self._count_blue_diamond_pixels(frame[by : by + h, bx : bx + w // 2])
                        if dia_px <= 12:
                            # v6.38 實圖修復 (032934/033454/034146，根除游蕩商人 21x 假失敗)：
                            # 聚焦單格物品圖示與價格條（排除大面積靜態藍底稀釋均值差），並將等待由 0.85s 延至 1.85s 涵蓋伺服器換購＋翻牌動畫！
                            vx0 = max(20, bx + 8)
                            vy0 = max(400, by - 125)
                            vw = min(700 - vx0, max(80, w - 16))
                            vh = min(1030 - vy0, min(200, h + 125))
                            safe_buys.append((pt_c[0], pt_c[1], (vx0, vy0, vw, vh)))
            if safe_buys:
                safe_buys.sort(key=lambda it: (it[1] // 80, it[0]))
                target_pt = (safe_buys[0][0], safe_buys[0][1])
                card_roi = safe_buys[0][2]
                self._shop_bought_pts.append(target_pt)
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=target_pt,
                    verify_roi=card_roi,
                    poll_timeout_sec=1.85,
                    reason=f"[最佳路徑 #05] 游蕩商人零鑽石採購普通資源商品 {target_pt}（v6.38 聚焦圖示價格區＋1.85s 驗收）",
                    check_blacklist=False,
                )
            # 檢查綠鈕「免費刷新」(495, 224, 202, 76)，VIP10＋艾格妮絲最高 8+ 次，上限調升至 12 次
            if self._shop_refreshes < 12:
                g_crop = frame[228:296, 505:685]
                g_hsv = cv2.cvtColor(g_crop, cv2.COLOR_BGR2HSV)
                g_ratio = float(cv2.countNonZero(cv2.inRange(g_hsv, _SHOP_GREEN_LO, _SHOP_GREEN_HI))) / float(
                    g_crop.shape[0] * g_crop.shape[1]
                )
                ref_dia = self._count_blue_diamond_pixels(g_crop)
                if g_ratio >= 0.28 and ref_dia <= 8:
                    self._shop_refreshes += 1
                    self._shop_bought_pts.clear()
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(596, 263),
                        verify_roi=(20, 380, 680, 650),
                        poll_timeout_sec=2.2,
                        reason=f"[最佳路徑 #05] 點擊游蕩商人綠色「免費刷新」(第 {self._shop_refreshes} 次)",
                        check_blacklist=False,
                    )
            # 檢查底部「神秘商店」(300, 1240) 是否有紅點 (355..410, 1190..1235)
            if has_red_badge(frame, (355, 1190, 55, 45), min_pixels=8):
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(300, 1240),
                    expected_screen="mystery_shop_screen",
                    poll_timeout_sec=2.4,
                    reason="[最佳路徑 #05] 切換至底部「神秘商店」消除免費刷新紅點",
                    check_blacklist=False,
                )
            self._pending_action_is_back = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(48, 44),
                expected_screen="main_city",
                poll_timeout_sec=2.8,
                reason="商店免費商品與刷新均已完成，點左上「←」(48,44) 直回主城（v6.62 杜絕 BACK 彈出退出視窗）",
                check_blacklist=False,
            )

        if scr == "mystery_shop_screen":
            # v6.19 神秘商店零花費增強 + v6.54 Benchmark AU2a（單次全架 inRange＋TLS dst=＋countNonZero<5000 早退＋整數行和，1,857.05->727.96ms 快 2.55x、0 誤差）
            ms_buf = getattr(_PET_HSV_TLS, "ms_buf", None)
            if ms_buf is None:
                ms_buf = (
                    np.empty((775, 650, 3), dtype=np.uint8),
                    np.empty((775, 650), dtype=np.uint8),
                    np.empty((62, 167, 3), dtype=np.uint8),
                    np.empty((62, 167), dtype=np.uint8),
                )
                _PET_HSV_TLS.ms_buf = ms_buf
            sh_hsv, gm_all, r_hsv, r_mask = ms_buf
            # 1) 先掃描畫面中是否有「綠底必買卡片」或價格條嚴格標示「免费」（無數字、無藍鑽、無黃徽章），白拿免費強化道具後再刷新！
            if self._mystery_free_claims < 6:
                cv2.cvtColor(frame[410:1185, 35:685], cv2.COLOR_BGR2HSV, dst=sh_hsv)
                cv2.inRange(sh_hsv, _MS_G_LO, _MS_G_HI, dst=gm_all)
                green_card_rows: List[Tuple[int, int, int]] = []  # (cx, top_y, bot_y)
                if cv2.countNonZero(gm_all) >= 5000:
                    for cx1, cx2 in _MS_COLS:
                        cw = cx2 - cx1
                        col_gm = gm_all[:, cx1 - 35 : cx2 - 35]
                        if cv2.countNonZero(col_gm) < 5000:
                            continue
                        thresh_sum = ((cw + 3) // 4) * 255
                        row_ok = col_gm.sum(axis=1, dtype=np.uint32) >= thresh_sum
                        in_seg = False
                        seg_s = 0
                        for yi, ok_y in enumerate(row_ok.tolist()):
                            if ok_y and not in_seg:
                                in_seg = True
                                seg_s = yi
                            elif (not ok_y) and in_seg:
                                in_seg = False
                                if yi - seg_s >= 105:
                                    green_card_rows.append(((cx1 + cx2) // 2, 410 + seg_s, 410 + yi))
                        if in_seg and (len(row_ok) - seg_s) >= 105:
                            green_card_rows.append(((cx1 + cx2) // 2, 410 + seg_s, 410 + len(row_ok)))
                for gcx, gy1, gy2 in green_card_rows:
                    # 若綠底必買卡的底部價格條已被底部導覽列切掉 (gy2 >= 1145)，先往上滑動把「免费」價格條完整拉出來！
                    if gy2 >= 1145 and not self._mystery_scrolled:
                        self._mystery_scrolled = True
                        return ActionPlan(
                            kind="swipe",
                            swipe_coords=(360, 980, 360, 620, 380),
                            verify_roi=(40, 420, 640, 740),
                            poll_timeout_sec=1.6,
                            reason="[最佳路徑 #05] 神秘商店底排偵測到綠底免費「必買」卡片，先上滑露出底部「免費」領取鈕",
                            check_blacklist=False,
                        )
                    # 價格條位於綠底卡片底部 (gy2-10 .. gy2+68)；嚴格用單行 OCR 確認純「免费」且不含任何數字／鑽石／代幣！
                    py1 = max(420, min(1135, gy2 - 12))
                    py2 = min(1190, gy2 + 68)
                    px1 = max(40, gcx - 95)
                    pw = min(190, 710 - px1)
                    ph = max(28, py2 - py1)
                    p_crop = frame[py1 : py1 + ph, px1 : px1 + pw]
                    if not self._has_blue_diamond_pixels(p_crop):
                        p_txt = self.fsm.ocr.normalize_zh(
                            self.fsm.ocr.read_roi_text(frame, (px1, py1, pw, ph), single_line=True).text
                        )
                        if "免费" in p_txt and not any(ch.isdigit() for ch in p_txt) and not any(
                            b in p_txt for b in ("钻石", "购买", "充值", "¥", "$")
                        ):
                            self._mystery_free_claims += 1
                            self._pending_action_is_claim = True
                            return ActionPlan(
                                kind="tap_xy",
                                target_xy=(gcx, py1 + ph // 2),
                                verify_roi=(px1, max(410, gy1), pw, min(280, (py1 + ph) - max(410, gy1))),
                                poll_timeout_sec=1.35,
                                reason=f"[最佳路徑 #05] 領取神秘商店綠底必買純「免費」商品 ({gcx},{py1 + ph // 2}，OCR={p_txt}，零花費)",
                                check_blacklist=False,
                            )

            # 2) 神秘商店綠色「免費刷新」(598, 320)，上限 10 次，嚴禁點右上 (674, 232) 艾格妮絲說明氣泡！
            if self._mystery_refreshes < 10:
                g_crop = frame[268:330, 505:672]
                cv2.cvtColor(g_crop, cv2.COLOR_BGR2HSV, dst=r_hsv)
                cv2.inRange(r_hsv, _SHOP_GREEN_LO, _SHOP_GREEN_HI, dst=r_mask)
                g_ratio = float(cv2.countNonZero(r_mask)) / float(62 * 167)
                ref_dia = self._count_blue_diamond_pixels(g_crop)
                if g_ratio >= 0.26 and ref_dia <= 8:
                    self._mystery_refreshes += 1
                    self._mystery_scrolled = False
                    self._pending_action_is_claim = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(598, 320),
                        verify_roi=(480, 260, 210, 90),
                        poll_timeout_sec=1.35,
                        reason=f"[最佳路徑 #05] 點擊神秘商店綠色「免費刷新」(598,320，鎖定刷新按鈕區驗收，第 {self._mystery_refreshes} 次)",
                        check_blacklist=False,
                    )
            self._mystery_shop_exhausted = True
            self._pending_action_is_back = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(48, 44),
                expected_screen="main_city",
                poll_timeout_sec=2.4,
                reason="神秘商店免費刷新完畢，點左上「←」(48,44) 一步直回主城（避開頂邊抖動與重複進店）",
                check_blacklist=False,
            )

        # [#06] 背包：依序點擊頂部有紅點之分頁消除新獲得道具紅點
        if scr == "bag_screen":
            bdots, _ = self.detector.detect(frame, extra_exclusions=[(0, 0, 720, 68), (0, 165, 720, 1115)])
            visited = self.visited_by_key.setdefault("scr:bag_screen", [])
            unvisited = [
                d for d in sorted(bdots, key=lambda c: c.center[0])
                if all((d.center[0] - vx) ** 2 + (d.center[1] - vy) ** 2 > 26 * 26 for vx, vy in visited)
            ]
            if unvisited:
                td = unvisited[0]
                visited.append(td.center)
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(max(45, td.center[0] - 35), 118),
                    verify_roi=(20, 170, 680, 920),
                    poll_timeout_sec=1.4,
                    reason=f"[最佳路徑 #06] 點擊背包頂部紅點分頁 {td.center} 消除新道具紅點（v6.45 延至 1.4s 消除切頁假逾時）",
                    check_blacklist=False,
                )
            self._pending_action_is_back = True
            return ActionPlan(kind="back", expected_screen="main_city", reason="背包分頁紅點已全數消除，返回主城", check_blacklist=False)

        # v6.45 實圖修復 (100700_734)：每日任務頁僅領取真正綠色「領取／一鍵領取」或切換底部有紅點分頁（y=1075..1160），
        # 嚴禁把列表內生肉獎勵圖示 (303,762) 誤當成紅點空點 3 次！無可領即點右上 X (686,120) 秒回主城
        if scr == "daily_missions_screen":
            claim_hit = self._find_subscreen_free_claim(frame)
            if claim_hit is not None:
                cxy, eroi, rtxt = claim_hit
                self._subscreen_claimed_pts.append(cxy)
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=cxy,
                    blacklist_roi=eroi,
                    verify_roi=(20, 160, 680, 920),
                    poll_timeout_sec=1.5,
                    reason=f"[每日任務] 點擊免費獎勵按鈕「{rtxt}」",
                    check_blacklist=True,
                )
            tab_dots, _ = self.detector.detect(frame, extra_exclusions=[(0, 0, 720, 1070), (0, 1170, 720, 110)])
            visited_dm = self.visited_by_key.setdefault("scr:daily_missions_tabs", [])
            unvis_dm = [
                d for d in tab_dots
                if all((d.center[0] - vx) ** 2 + (d.center[1] - vy) ** 2 > 36 * 36 for vx, vy in visited_dm)
            ]
            if unvis_dm:
                td = unvis_dm[0]
                visited_dm.append(td.center)
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(max(160, td.center[0] - 50), 1130),
                    verify_roi=(20, 440, 680, 620),
                    poll_timeout_sec=1.4,
                    reason=f"[v6.45 每日任務] 切換至底部紅點分頁 {td.center} 檢查可領獎勵",
                    check_blacklist=False,
                )
            self._pending_action_is_back = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(686, 120),
                expected_screen="main_city",
                poll_timeout_sec=2.0,
                reason="[v6.45 每日任務] 無可領綠色獎勵（略過生肉圖示誤判），點右上 X (686,120) 安全關閉返回主城",
                check_blacklist=False,
            )

        # [#08] 探險掛機寶箱
        if scr == "explore_idle_popup":
            self._pending_action_is_claim = True
            return ActionPlan(
                kind="tap_template",
                template_id="btn_explore_popup_claim",
                verify_roi=(180, 780, 360, 220),
                poll_timeout_sec=1.6,
                reason="[最佳路徑 #08] 點擊掛機收益彈窗綠色「領取」（v6.20 給足 1.6s 領獎動畫等待）",
                check_blacklist=False,
            )

        if scr == "explore_screen":
            if self.fsm.matcher.match_one(frame, "btn_explore_claim").matched:
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_explore_claim",
                    expected_screen="explore_idle_popup",
                    poll_timeout_sec=2.0,
                    reason="[最佳路徑 #08] 點擊探險右側綠色「領取」寶箱按鈕（v6.20 鎖定預期畫面杜絕 3D 戰鬥動畫騙過 absdiff 連點）",
                    check_blacklist=False,
                )
            self._pending_action_is_back = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(48, 44),
                expected_screen="main_city",
                poll_timeout_sec=2.5,
                reason="探險掛機寶箱已領取，點左上「←」(48,44) 返回主城（v6.24 杜絕 BACK 失效與退出彈窗）",
                check_blacklist=False,
            )

        # [#07] 英雄列表 -> 英雄招募免費單抽＋積分寶箱 ＋ 特訓營空位自動放入 1 級英雄
        if scr == "heroes_screen":
            self._drill_camp_stage = 0
            if not self._heroes_recruit_checked and has_red_badge(frame, (655, 1148, 60, 50), min_pixels=10):
                self._heroes_recruit_checked = True
                self._pending_action_is_dive = True
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_heroes_recruit_entry",
                    expected_screen="recruit_screen",
                    poll_timeout_sec=3.0,
                    reason="[最佳路徑 #07] 點擊英雄列表右下「英雄招募」紅點領取積分寶箱與免費招募（v6.68 延至 3.0s）",
                    check_blacklist=False,
                )
            if not self._heroes_drill_checked and has_red_badge(frame, (315, 1148, 55, 50), min_pixels=10):
                self._heroes_drill_checked = True
                self._drill_camp_stage = 1
                self._pending_action_is_dive = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(258, 1215),
                    verify_roi=(20, 120, 680, 1060),
                    reason="[最佳路徑 #07] 點擊英雄列表左下「特訓營」紅點填入免費空位",
                    check_blacklist=False,
                )
            self._pending_action_is_back = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(44, 36),
                expected_screen="main_city",
                poll_timeout_sec=3.6,
                reason="英雄免費招募與特訓營已檢查完畢，點左上「←」(44,36) 返回主城（v6.68 居中＋延至 3.6s 杜絕返城穿透領主頭像）",
                check_blacklist=False,
            )

        # 特訓營三步零鑽石自動放入空位：動態偵測深藍暗底「+」空位 (V<102) -> 選第1隻1級英雄 (158,438) -> 點「確認」(360,905)
        if self._drill_camp_stage > 0 and scr == "unknown":
            if self._drill_camp_stage == 1:
                empty_slot: Optional[Tuple[int, int]] = None
                best_v = 102.0
                for cy in (915, 1052, 1188):
                    for cx in (92, 226, 360, 494, 628):
                        patch = frame[cy - 42 : cy + 42, cx - 42 : cx + 42]
                        if patch.size == 0:
                            continue
                        # v6.53 Benchmark AT5b：免 BGR2HSV 直算 max(B,G,R) 均值（快 2.43x、誤差 2.84e-14）
                        mv = fast_hsv_v_mean(patch)
                        if mv < best_v:
                            best_v = mv
                            empty_slot = (cx, cy)
                if empty_slot is not None:
                    self._drill_camp_stage = 2
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=empty_slot,
                        verify_roi=(60, 220, 600, 760),
                        reason=f"[最佳路徑 #07] 動態鎖定特訓營深底免費空位「+」{empty_slot} (V={best_v:.0f}) 開啟英雄選擇視窗",
                        check_blacklist=False,
                    )
                self._drill_camp_stage = 0
                self._pending_action_is_back = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(46, 44),
                    expected_screen="heroes_screen",
                    poll_timeout_sec=1.8,
                    reason="[最佳路徑 #07] 特訓營目前無深底「+」空位，點左上返回箭頭 (46,44) 退回英雄列表",
                    check_blacklist=False,
                )
            if self._drill_camp_stage == 2:
                self._drill_camp_stage = 3
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(158, 438),
                    verify_roi=(180, 840, 360, 130),
                    reason="[最佳路徑 #07] 選擇左上第 1 隻 1 級英雄放入特訓營免費升 80 級",
                    check_blacklist=False,
                )
            if self._drill_camp_stage == 3:
                self._drill_camp_stage = 0
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 905),
                    verify_roi=(60, 220, 600, 760),
                    reason="[最佳路徑 #07] 點擊特訓營「確認」(360,905) 完成放入並消除紅點",
                    check_blacklist=False,
                )

        if scr == "recruit_screen":
            # 0) 優先領取右側發光「積分寶箱」(658, 448) 免費積分獎勵！
            if has_red_badge(frame, (655, 395, 58, 55), min_pixels=8):
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(658, 448),
                    verify_roi=(180, 220, 360, 560),
                    reason="[最佳路徑 #07] 點擊英雄招募右側「積分寶箱」(658,448) 領取免費獎勵",
                    check_blacklist=False,
                )
            for pool_name, btn_roi in (("高級招募", (46, 808, 292, 84)), ("史詩招募", (46, 1168, 292, 84))):
                crop, (rx, ry, rw, rh) = self.fsm.ocr.crop_roi(frame, btn_roi)
                g_ratio = fast_color_excess_ratio(crop, 1, 2, 35, 130)
                if g_ratio >= 0.25:
                    txt = self.fsm.ocr.normalize_zh(self.fsm.ocr.read_roi_text(frame, btn_roi, single_line=False).text)
                    if "免费" in txt and "钻石" not in txt:
                        self._pending_action_is_claim = True
                        return ActionPlan(
                            kind="tap_xy",
                            target_xy=(rx + rw // 2, ry + rh // 2),
                            verify_roi=btn_roi,
                            poll_timeout_sec=1.6,
                            reason=f"[最佳路徑 #07] 執行「{pool_name}」綠色免費單抽（等抽卡動畫切入）",
                            check_blacklist=False,
                        )
            self._pending_action_is_back = True
            return ActionPlan(kind="back", expected_screen="heroes_screen", reason="免費招募與積分寶箱已領完，返回英雄列表", check_blacklist=False)

        # [#13] 統帥 VIP：連續登錄日曆 (630, 285) ＋ 每日免費特權禮包綠「領取」(580, 825)，禁碰下方 ¥328！
        if scr == "vip_screen":
            if not self._vip_streak_checked and has_red_badge(frame, (595, 225, 95, 60), min_pixels=8):
                self._vip_streak_checked = True
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(630, 285),
                    verify_roi=(120, 160, 480, 760),
                    poll_timeout_sec=2.2,
                    reason="[最佳路徑 #13] 點擊統帥右上「連續登錄日曆」領取每日統帥點數（v6.59 延至 2.2s 防午夜假逾時）",
                    check_blacklist=False,
                )
            if not self._vip_free_checked:
                self._vip_free_checked = True
                # 實測綠「領取」按鈕精準中心為 (580, 825)（位於 y=785..865，避開 y>=880 付費區）
                g_vip = frame[790:860, 505:660]
                g_vip_r = fast_color_excess_ratio(g_vip, 1, 2, 28, 120)
                free_txt = self.fsm.ocr.read_roi_text(frame, (485, 780, 195, 90), single_line=False).text
                if g_vip_r >= 0.22 or "领取" in self.fsm.ocr.normalize_zh(free_txt):
                    self._pending_action_is_claim = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(580, 825),
                        verify_roi=(80, 720, 580, 150),
                        poll_timeout_sec=2.2,
                        reason="[最佳路徑 #13] 點擊統帥「每日免費禮包」綠色領取按鈕 (580,825)（v6.59 延至 2.2s）",
                        check_blacklist=False,
                    )
            self._vip_exhausted = True
            self._pending_action_is_back = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(48, 44),
                expected_screen="main_city",
                poll_timeout_sec=2.8,
                reason="統帥免費獎勵已巡檢完畢，點左上「←」(48,44) 直回主城（v6.59 延至 2.8s 防穿透領主頭像）",
                check_blacklist=False,
            )

        # [#03] 郵件：ALAS 白底頁籤偵測 ＋ 精準紅點區驗證 ＋ 左上返回箭頭秒回主城
        if scr == "mail_screen":
            visited_tabs = self.visited_by_key.setdefault("scr:mail_tabs", [])
            mail_tabs = (
                ("戰爭", (85, 96), (112, 62, 46, 36)),
                ("聯盟", (222, 96), (248, 62, 46, 36)),
                ("系統", (360, 96), (386, 62, 46, 36)),
                ("報告", (497, 96), (524, 62, 46, 36)),
            )
            active_idx: Optional[int] = None
            best_luma = 0.0
            for idx, (_, (tx, ty), _) in enumerate(mail_tabs):
                patch = frame[max(0, ty - 16) : ty + 16, max(0, tx - 38) : tx + 38]
                if patch.size > 0:
                    lv = fast_gray_mean(patch)
                    if lv > best_luma:
                        best_luma = lv
                        active_idx = idx
            if best_luma < 185.0:
                active_idx = None

            target_idx: Optional[int] = None
            if (
                active_idx is not None
                and mail_tabs[active_idx][1] not in visited_tabs
                and has_red_badge(frame, mail_tabs[active_idx][2], min_pixels=8)
            ):
                target_idx = active_idx
            else:
                for idx, (_, txy, broi) in enumerate(mail_tabs):
                    if txy not in visited_tabs and has_red_badge(frame, broi, min_pixels=8):
                        target_idx = idx
                        break

            if target_idx is not None:
                tname, txy, broi = mail_tabs[target_idx]
                if active_idx != target_idx:
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=txy,
                        verify_roi=(20, 62, 680, 70),
                        poll_timeout_sec=0.85,
                        reason=f"[最佳路徑 #03] 切換至有紅點之「{tname}」信件分頁",
                        check_blacklist=False,
                    )
                visited_tabs.append(txy)
                self._pending_action_is_claim = True
                tight_badge = (broi[0] + 8, broi[1] + 14, 34, 34)
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(536, 1242),
                    verify_roi=tight_badge,
                    poll_timeout_sec=2.6,
                    reason=f"[最佳路徑 #03] 於「{tname}」分頁點擊「一鍵已讀&領取」（v6.68 延至 2.6s 消除彈窗載入假逾時）",
                    check_blacklist=False,
                )
            self._pending_action_is_back = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(44, 36),
                expected_screen="main_city",
                poll_timeout_sec=3.0,
                reason="所有紅點信件分頁均已領取，點左上「←」(44,36) 一步直回主城（v6.68 居中對齊＋延至 3.0s）",
                check_blacklist=False,
            )

        # [#04] 聯盟寶箱畫面：底部一鍵領取 ＋ 盟友贈禮逐列綠鈕「領取」 ＋ 戰利品↔盟友贈禮雙向紅點切分頁 ＋ 左上「←」返回
        if scr == "alliance_chest_screen":
            g_crop = frame[1138:1230, 215:505]
            g_ratio = fast_color_excess_ratio(g_crop, 1, 2, 30, 130)
            if g_ratio >= 0.25 and self._alliance_chest_claims < 12:
                self._alliance_chest_claims += 1
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 1185),
                    verify_roi=(40, 420, 640, 810),
                    reason="[最佳路徑 #04] 點擊聯盟寶箱「戰利品」置中綠色「一鍵領取」(360,1185)",
                    check_blacklist=False,
                )
            gr_crop = frame[1145:1230, 505:690]
            gr_ratio = fast_color_excess_ratio(gr_crop, 1, 2, 30, 130)
            if gr_ratio >= 0.25 and self._alliance_chest_claims < 12:
                self._alliance_chest_claims += 1
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(595, 1185),
                    verify_roi=(40, 420, 640, 810),
                    reason="[最佳路徑 #04] 點擊聯盟寶箱「盟友贈禮」右下綠色「一鍵領取」(595,1185)",
                    check_blacklist=False,
                )
            if self._alliance_chest_claims < 12:
                # v6.52 Benchmark AS2a：複用 bhsv 切片免二次 cvtColor＋TLS dst=＋早退（快 1.13x、0 誤差）
                ac_buf = getattr(_PET_HSV_TLS, "ac_buf", None)
                if ac_buf is None:
                    ac_buf = (
                        np.empty((560, 160, 3), dtype=np.uint8),
                        np.empty((560, 160), dtype=np.uint8),
                        np.array([38, 100, 110], dtype=np.uint8),
                        np.array([82, 255, 255], dtype=np.uint8),
                    )
                    _PET_HSV_TLS.ac_buf = ac_buf
                bhsv, gmask, ac_g_lo, ac_g_hi = ac_buf
                cv2.cvtColor(frame[560:1120, 530:690], cv2.COLOR_BGR2HSV, dst=bhsv)
                cv2.inRange(bhsv, ac_g_lo, ac_g_hi, dst=gmask)
                green_rows = []
                if cv2.countNonZero(gmask) >= 120:
                    cnts, _ = cv2.findContours(gmask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                    for c in cnts:
                        bx, by, bw, bh = cv2.boundingRect(c)
                        if bw >= 85 and bh >= 34:
                            dmask = gmask[by : by + bh, bx : bx + bw]
                            cv2.inRange(bhsv[by : by + bh, bx : bx + bw], self._BLUE_DIA_LO, self._BLUE_DIA_HI, dst=dmask)
                            if cv2.countNonZero(dmask) <= 6:
                                green_rows.append((530 + bx + bw // 2, 560 + by + bh // 2))
                if green_rows:
                    green_rows.sort(key=lambda pt: pt[1])
                    gx, gy = green_rows[0]
                    self._alliance_chest_claims += 1
                    self._pending_action_is_claim = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(gx, gy),
                        verify_roi=(40, 540, 640, 590),
                        poll_timeout_sec=1.1,
                        reason=f"[最佳路徑 #04] 點擊聯盟寶箱列表綠色免費「領取」({gx},{gy})（第 {self._alliance_chest_claims}/12 次）",
                        check_blacklist=False,
                    )
            ls = cv2.sumElems(frame[350:392, 110:260])
            rs = cv2.sumElems(frame[350:392, 460:610])
            _tab_denom = float(42 * 150 * 3)
            left_tab_luma = (ls[0] + ls[1] + ls[2]) / _tab_denom
            right_tab_luma = (rs[0] + rs[1] + rs[2]) / _tab_denom
            if not self._alliance_chest_gift_checked and left_tab_luma > right_tab_luma + 8.0 and has_red_badge(frame, (655, 325, 52, 42), min_pixels=8):
                self._alliance_chest_gift_checked = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(535, 368),
                    verify_roi=(40, 320, 640, 880),
                    reason="[最佳路徑 #04] 切換至聯盟寶箱「盟友贈禮」分頁",
                    check_blacklist=False,
                )
            if not self._alliance_chest_spoil_checked and right_tab_luma > left_tab_luma + 8.0 and has_red_badge(frame, (305, 325, 70, 42), min_pixels=8):
                self._alliance_chest_spoil_checked = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(195, 368),
                    verify_roi=(40, 320, 640, 880),
                    reason="[最佳路徑 #04] 切換至聯盟寶箱「戰利品寶箱」紅點分頁一鍵領取",
                    check_blacklist=False,
                )
            self._pending_action_is_back = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(48, 44),
                expected_screen="alliance_menu",
                poll_timeout_sec=2.2,
                reason="聯盟寶箱已領完，點左上「←」(48,44) 返回聯盟選單",
                check_blacklist=False,
            )

        if scr == "alliance_help_screen":
            if self.fsm.matcher.match_one(frame, "btn_alliance_help_all").matched:
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_template",
                    template_id="btn_alliance_help_all",
                    verify_roi=(180, 1140, 360, 115),
                    reason="[最佳路徑 #04] 點擊聯盟互助「全部幫助」",
                    check_blacklist=False,
                )
            self._pending_action_is_back = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(48, 44),
                expected_screen="alliance_menu",
                poll_timeout_sec=2.0,
                reason="聯盟互助已完成，點左上「←」(48,44) 返回聯盟選單",
                check_blacklist=False,
            )

        # [#09] 左側佇列總覽面板：完整涵蓋 y=295..875（倉庫補給／生命之樹／地心探險裝備鍛爐／遊歷補給免費領取！）
        if scr == "left_sidebar":
            sbd, _ = self.detector.detect(frame, extra_exclusions=self._screen_exclusions("left_sidebar"))
            visited_sb = self.visited_by_key.setdefault("scr:left_sidebar", [])
            unvisited_sb = [
                d for d in sorted(sbd, key=lambda c: c.center[1])
                if all((d.center[0] - vx) ** 2 + (d.center[1] - vy) ** 2 > 24 * 24 for vx, vy in visited_sb)
            ]
            for cand in unvisited_sb:
                row_txt = self.fsm.ocr.normalize_zh(
                    self.fsm.ocr.read_roi_text(frame, (70, max(285, cand.center[1] - 20), 270, 72), single_line=False).text
                )
                if "空闲" in row_txt and not any(k in row_txt for k in ("已完成", "可收集", "免费", "可扫荡", "可捐献")):
                    visited_sb.append(cand.center)
                    continue
                visited_sb.append(cand.center)
                if "仓库补给" in row_txt:
                    self._jumped_warehouse_from_sb = True
                elif "晨曦" in row_txt or "生命之树" in row_txt:
                    self._jumped_dawn_island = True
                    self._dawn_taps = 0
                elif "装备锻炉" in row_txt or "地心" in row_txt or "可扫荡" in row_txt:
                    self._jumped_earth_core = True
                    self._earth_core_stage = 0
                elif "游历补给" in row_txt:
                    self._jumped_travel_supply = True
                    self._travel_supply_stage = 0
                self._pending_action_is_dive = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(max(355, cand.center[0] - 16), min(865, cand.center[1] + 16)),
                    verify_roi=(0, 200, 720, 960),
                    reason=f"[最佳路徑 #09] 點擊左側佇列面板紅點項目「{row_txt or '完成佇列'}」{cand.center}",
                    check_blacklist=False,
                )
            if not self._sidebar_scrolled:
                self._sidebar_scrolled = True
                visited_sb.clear()
                sb_bot_txt = self.fsm.ocr.normalize_zh(
                    self.fsm.ocr.read_roi_text(frame, (30, 700, 350, 175), single_line=False).text
                )
                if not any(k in sb_bot_txt for k in ("专家", "阵线", "最后", "战争学院", "雪原", "游历", "仓库", "补给", "炼晶", "地心", "宠物", "晨曦")):
                    return ActionPlan(
                        kind="swipe",
                        swipe_coords=(195, 760, 195, 320, 420),
                        verify_roi=(45, 315, 310, 515),
                        poll_timeout_sec=2.45,
                        reason="[最佳路徑 #09] 向下捲動左側佇列面板檢查倉庫補給、生命之樹、地心探險與遊歷補給（v6.68 對齊 2.45s 消除捲動假逾時）",
                        check_blacklist=False,
                    )
            self._pending_action_is_back = True
            return ActionPlan(
                kind="tap_template",
                template_id="btn_left_sidebar_close",
                expected_screen="main_city",
                poll_timeout_sec=2.8,
                reason="左側佇列面板可領紅點已巡檢完畢，收合面板返回主城（v6.63 延至 2.8s 消除收合假逾時）",
                check_blacklist=False,
            )

        # v6.26 熱點修復：非主動巡檢 #00 領主頭像而意外進入 chief_profile_screen 時，禁止盲試探裝備／寶石紅點疊出浮層卡退出，1 步直退主城
        if scr == "chief_profile_screen" and not self._entered_chief_profile:
            return ActionPlan(
                kind="tap_xy",
                target_xy=(46, 38),
                expected_screen="main_city",
                poll_timeout_sec=3.8,
                reason="意外進入領主檔案（非主動 #00 巡檢），直點左上「←」(46,38) 正中並延至 3.8s 安全回主城（v6.66 消除 3D 返城連點穿透）",
                check_blacklist=False,
            )

        # [#00] 左上「領主頭像」(86,9)：清除點讚紅點 ＋ 零鑽石領主寶石升級 (65,45 -> 115,225 -> 160,878 -> 360,195 -> 360,1102)
        if self._entered_chief_profile and scr in ("unknown", "chief_profile_screen"):
            if self._chief_profile_stage == 0:
                self._chief_profile_stage = 1
                # 若右下點讚愛心 (655..705, 695..745) 有紅點先點掉
                if has_red_badge(frame, (655, 695, 55, 55), min_pixels=8):
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(665, 730),
                        verify_roi=(60, 140, 600, 960),
                        reason="[最佳路徑 #00] 點擊領主頭像右下點讚愛心紅點消除通知",
                        check_blacklist=False,
                    )
                # 偵測 6 格領主裝備上任一紅點進入裝備詳情
                gdots, _ = self.detector.detect(frame, extra_exclusions=[(0, 0, 720, 150), (0, 660, 720, 620)])
                if gdots:
                    gx, gy = gdots[0].center
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(max(65, gx - 38), min(590, gy + 38)),
                        verify_roi=(40, 140, 640, 820),
                        reason=f"[最佳路徑 #00] 點擊有紅點之領主裝備槽 {gdots[0].center}",
                        check_blacklist=False,
                    )
                self._entered_chief_profile = False
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(48, 44),
                    expected_screen="main_city",
                    poll_timeout_sec=2.2,
                    reason="領主頭像已無紅點，點左上返回箭頭 (48,44) 返回主城（杜絕 BACK 無效與頂緣抖動）",
                    check_blacklist=False,
                )
            if self._chief_profile_stage == 1:
                # 檢查是否剛開「點讚記錄」彈窗 -> 關閉回領主頭像再點裝備；否則點「寶石升級」(160, 878)
                top_txt = self.fsm.ocr.normalize_zh(self.fsm.ocr.read_roi_text(frame, (220, 120, 280, 65), single_line=True).text)
                if "点赞" in top_txt:
                    self._chief_profile_stage = 0
                    return ActionPlan(kind="back", reason="關閉點讚記錄返回領主頁檢查裝備紅點", check_blacklist=False)
                btn_txt = self.fsm.ocr.normalize_zh(self.fsm.ocr.read_roi_text(frame, (55, 835, 220, 88), single_line=True).text)
                if "宝石" in btn_txt:
                    self._chief_profile_stage = 2
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(160, 878),
                        verify_roi=(40, 140, 640, 1080),
                        reason="[最佳路徑 #00] 點擊領主裝備彈窗「寶石升級」(160,878)",
                        check_blacklist=False,
                    )
                self._entered_chief_profile = False
                return ActionPlan(kind="back", reason="領主裝備無可免費升級項目，返回主城", check_blacklist=False)
            if self._chief_profile_stage == 2:
                self._chief_profile_stage = 3
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 195),
                    verify_roi=(120, 820, 480, 360),
                    reason="[最佳路徑 #00] 選取中央最上方可升級領主寶石 (360,195)",
                    check_blacklist=False,
                )
            if self._chief_profile_stage == 3:
                self._chief_profile_stage = 4
                cost_txt = self.fsm.ocr.normalize_zh(self.fsm.ocr.read_roi_text(frame, (150, 880, 420, 180), single_line=False).text)
                btn_txt = self.fsm.ocr.normalize_zh(self.fsm.ocr.read_roi_text(frame, (200, 1054, 320, 96), single_line=True).text)
                if "升级" in btn_txt and "钻石" not in cost_txt and "不足" not in cost_txt:
                    self._pending_action_is_claim = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(360, 1102),
                        verify_roi=(120, 560, 480, 600),
                        reason="[最佳路徑 #00] 確認零鑽石消耗（僅耗指南＋圖紙），點擊領主寶石「升級」(360,1102)",
                        check_blacklist=False,
                    )
                self._entered_chief_profile = False
                return ActionPlan(kind="back", reason="領主寶石材料不足或已升級完畢，返回主城", check_blacklist=False)
            self._entered_chief_profile = False
            self._pending_action_is_back = True
            return ActionPlan(kind="back", reason="領主寶石升級完成，退回主城驗證紅點消除", check_blacklist=False)

        # [#14] 右上橘色購物車商城：上方橫幅木寶箱 (y=195..345，關閉外環濾網涵蓋「曙光市集」紅底可領取木寶箱！) ＋ 橫滑 ＋ 每日特惠銀「免費」寶箱，嚴禁碰 y>=600 課金鈕！
        if self._entered_deal_shop_cart and scr == "unknown":
            # 1) 檢查當前分頁橫幅右上免費木寶箱紅點 (x=550..705, y=195..345)（紅底如曙光市集須停用外環紅底濾網）
            ch_dots, _ = self.detector.detect(
                frame,
                extra_exclusions=[(0, 0, 545, 1280), (0, 0, 720, 190), (0, 350, 720, 930)],
                enable_ring_filter=False,
            )
            if ch_dots:
                cd = ch_dots[0]
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(cd.center[0] - 28, cd.center[1] + 25),
                    verify_roi=(460, 175, 250, 220),
                    poll_timeout_sec=1.2,
                    reason=f"[最佳路徑 #14] 點擊商城橫幅免費「可領取」木寶箱 {cd.center}",
                    check_blacklist=False,
                )
            # 1b) 補抓「曙光市集」等紅底頁右上木寶箱下方「可领取」白字 (565, 260, 120, 52)
            chest_lbl = self.fsm.ocr.normalize_zh(self.fsm.ocr.read_roi_text(frame, (565, 260, 120, 52), single_line=True).text)
            if "可领取" in chest_lbl and "¥" not in chest_lbl and "$" not in chest_lbl:
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(625, 255),
                    verify_roi=(540, 195, 165, 130),
                    poll_timeout_sec=1.2,
                    reason="[最佳路徑 #14] OCR 命中商城右上「可领取」免費木寶箱 (625,255)",
                    check_blacklist=False,
                )
            # 2) 檢查「每日特惠」左上銀色免費寶箱 (40..135, 370..475，OCR 顯示「免费」且無 ¥/$)
            silver_txt = self.fsm.ocr.normalize_zh(self.fsm.ocr.read_roi_text(frame, (30, 420, 118, 56), single_line=True).text)
            if "免费" in silver_txt and "¥" not in silver_txt and "$" not in silver_txt:
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(86, 420),
                    verify_roi=(20, 350, 200, 160),
                    reason="[最佳路徑 #14] 點擊「每日特惠」左上銀色「免費」寶箱 (86,420)（+100免費鑽！）",
                    check_blacklist=False,
                )
            # 3) 檢查上半部 y=180..560 綠色「免費」按鈕
            for bx, by, bw, bh in self.fsm.ocr.find_colorful_button_boxes(frame, (20, 180, 680, 380)):
                if self._count_blue_diamond_pixels(frame[by : by + bh, bx : bx + bw]) > 10:
                    continue
                txt = self.fsm.ocr.normalize_zh(self.fsm.ocr.read_roi_text(frame, (bx, by, bw, bh), single_line=True).text)
                if "免费" in txt and "¥" not in txt and "$" not in txt:
                    self._pending_action_is_claim = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(bx + bw // 2, by + bh // 2),
                        verify_roi=(20, 180, 680, 420),
                        reason=f"[最佳路徑 #14] 點擊商城「{txt}」免費寶箱按鈕",
                        check_blacklist=False,
                    )
            # 4) 檢查頂部分頁列 (y=75..165) 未點過的紅點分頁（避開左右「!」圖示，跳過已選取的白底分頁）
            tdots, _ = self.detector.detect(frame, extra_exclusions=[(0, 0, 720, 75), (0, 170, 720, 1110)])
            visited_ct = self.visited_by_key.setdefault("scr:deal_cart_tabs", [])
            for td in sorted(tdots, key=lambda c: c.center[0]):
                if td.center[0] < 65 or td.center[0] > 650:
                    continue
                if any(abs(td.center[0] - vx) <= 36 for vx, _ in visited_ct):
                    continue
                p_hsv = cv2.cvtColor(
                    frame[104:126, max(0, td.center[0] - 80) : max(5, td.center[0] - 35)], cv2.COLOR_BGR2HSV
                )
                if p_hsv.size > 0 and float(p_hsv[:, :, 2].mean()) > 228 and float(p_hsv[:, :, 1].mean()) < 32:
                    continue
                visited_ct.append(td.center)
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(max(75, td.center[0] - 55), 125),
                    verify_roi=(20, 75, 680, 280),
                    reason=f"[最佳路徑 #14] 切換商城頂部紅點分頁 {td.center}",
                    check_blacklist=False,
                )
            if self._cart_tabs_walked < 3:
                self._cart_tabs_walked += 1
                visited_ct.clear()
                return ActionPlan(
                    kind="swipe",
                    swipe_coords=(560, 138, 80, 138, 550),
                    verify_roi=(20, 75, 680, 100),
                    reason="[最佳路徑 #14] 精準橫滑商城頂部分頁列 (560,138->80,138) 尋找「每日特惠」銀寶箱",
                    check_blacklist=False,
                )
            self._pending_action_is_back = True
            return ActionPlan(kind="back", expected_screen="main_city", reason="商城免費木寶箱與每日特惠銀寶箱均已巡檢完畢，返回主城", check_blacklist=False)

        return None

    # -------------------- 回主城結算：檢查紅點是否真正消除 ＋ 蒸餾最佳路徑 --------------------

    def _settle_city_dot_on_return(self, city_frame: np.ndarray) -> None:
        if self._locked_city_dot is None or self.fsm is None:
            return
        cx, cy = self._locked_city_dot
        check_roi = (max(0, cx - 26), max(0, cy - 26), 52, 52)
        still_has_dot = has_red_badge(city_frame, check_roi, min_pixels=10)
        delta_claims = max(0, self.rewards_claimed - self._rewards_at_dive_start)

        if not still_has_dot:
            # 紅點已真正消除！立即蒸餾並永久保存最短點擊路徑（剔除所有無效點擊）！
            self.dots_cleared_count += 1
            if self._optimal_store is not None and self._raw_trace:
                self._optimal_store.record_distilled_trace(
                    dot_key=self._locked_dot_key,
                    label=self._locked_dot_label,
                    raw_trace=self._raw_trace,
                )
            self.fsm.path_optimizer.record_red_dot_dive_result(
                "main_city",
                self._locked_city_dot,
                delta_claims,
                dot_cleared=True,
            )
            self._locked_city_dot = None
            self._locked_dot_key = ""
            self._raw_trace.clear()
            self._replay_queue.clear()
            return

        # 紅點尚未消除：僅在「剛才那趟真的有領到獎勵／頒布政令 (delta_claims > 0)」時才允許重入接續清完（如律令所連發政令）！
        # 若整趟空手而回 (delta_claims == 0)，代表已徹底檢查完安全項目且為常駐未達標／課金假紅點，第 1 趟立刻結束並設 5 分鐘重檢＋存下 dHash 指紋，絕不連潛 3 次空轉！
        if (
            not self._mystery_shop_exhausted
            and not self._vip_exhausted
            and delta_claims > 0
            and self._locked_dot_reentries < 2
            and self._locked_dot_steps < self.max_probe_per_dot
        ):
            self._locked_dot_reentries += 1
            if self._used_replay_on_locked and self._optimal_store is not None:
                self._optimal_store.record_replay_outcome(self._locked_dot_key, cleared=False)
                self._used_replay_on_locked = False
            self._replay_queue.clear()
            self._reset_sub_handlers_for_new_dot()
            self._rewards_at_dive_start = self.rewards_claimed
            return

        # 已徹底檢查完該紅點內所有安全按鈕仍未消除：存下子頁首幀 dHash 指紋（供 5 分鐘後 1 步快檢早退）並設定 300 秒重檢，推進下一顆紅點！
        if delta_claims == 0 and self._locked_first_sub_dhash:
            self.fsm.path_optimizer.record_subpage_fingerprint(
                "main_city",
                self._locked_city_dot,
                self._locked_first_sub_dhash,
            )
        self.fsm.path_optimizer.record_red_dot_dive_result(
            "main_city",
            self._locked_city_dot,
            delta_claims,
            dot_cleared=False,
        )
        self._persistent_cooldown_until[self._cooldown_key("main_city", self._locked_city_dot)] = (
            time.time() + MAX_PATROL_COOLDOWN_SEC
        )
        self._save_cooldown()
        self._locked_city_dot = None
        self._locked_dot_key = ""
        self._locked_first_sub_dhash = ""
        self._locked_first_sub_checked = False
        self._raw_trace.clear()
        self._replay_queue.clear()

    def on_step_outcome(self, outcome: StepOutcome) -> None:
        progressed = bool(outcome.success and not outcome.blocked_by_blacklist)
        if self._last_planned_step is not None:
            self._last_planned_step["progressed"] = progressed
            if self._locked_city_dot is not None:
                self._raw_trace.append(self._last_planned_step)
                self._locked_dot_steps += 1
            self._last_planned_step = None

        if outcome.blocked_by_blacklist:
            self.blacklist_blocks += 1
            if self.depth > 0:
                self.depth -= 1
            self._pending_action_is_dive = False
            self._pending_action_is_back = False
            self._pending_action_is_claim = False
            return

        if self._pending_action_is_claim:
            self._pending_action_is_claim = False
            if outcome.success:
                self.rewards_claimed += 1
            elif outcome.screen_before == "mystery_shop_screen":
                # v6.12：神秘商店免費刷新點擊無變化時立即結束本輪刷新，避免連續空點 7 次
                self._mystery_refreshes = 10
        elif self._pending_action_is_dive:
            from_city = self._pending_dive_from_main_city
            self._pending_action_is_dive = False
            self._pending_dive_from_main_city = False
            if outcome.success and outcome.screen_after != "main_city":
                self.depth = min(self._active_max_depth, self.depth + 1)
                if from_city:
                    self.dives_count += 1
            elif from_city and self._locked_city_dot is not None and self.fsm is not None:
                # 在主城點擊後未離開主城 -> 設 5 分鐘重檢並釋放鎖定，避免原地空點
                self.fsm.path_optimizer.record_red_dot_dive_result("main_city", self._locked_city_dot, 0, dot_cleared=False)
                self._persistent_cooldown_until[self._cooldown_key("main_city", self._locked_city_dot)] = (
                    time.time() + MAX_PATROL_COOLDOWN_SEC
                )
                self._save_cooldown()
                self._locked_city_dot = None
                self._raw_trace.clear()
        elif self._pending_action_is_back:
            self._pending_action_is_back = False
            if outcome.screen_before != "congrats_dismiss_popup" and self.depth > 0:
                self.depth -= 1

        if (
            outcome.action_kind == "swipe"
            and not outcome.success
            and outcome.screen_before == "unknown"
            and 0 < self._tab_bar_swipes < 4
        ):
            # v6.22 固定 <=3 頁活動（如豐收與歡宴）頂部分頁列不可橫滑時立即止停，不再浪費第 2~4 次空滑！
            self._tab_bar_swipes = 4

        if outcome.screen_after == "main_city":
            self.depth = 0
            self._active_max_depth = self.max_depth
            self._entered_from_top_right_event = False
            self._entered_deal_shop_cart = False
            self._entered_chief_profile = False
            self._chief_profile_stage = 0
            self._jumped_dawn_island = False
            self._jumped_earth_core = False
            self._earth_core_stage = 0
            self._jumped_travel_supply = False
            self._travel_supply_stage = 0
            self._drill_camp_stage = 0
            self._pet_adv_in_dispatch_popup = False
            self._pet_adv_in_select_popup = False
        elif outcome.screen_after and outcome.screen_after not in ("unknown", "congrats_dismiss_popup"):
            self._unknown_visited.clear()
            if outcome.screen_after in self.screen_entry_depth:
                self.depth = min(self.depth, self.screen_entry_depth[outcome.screen_after])
            else:
                self.screen_entry_depth[outcome.screen_after] = self.depth

    def _record_and_return(self, scr: str, plan: ActionPlan, is_claim: bool = False) -> ActionPlan:
        self._last_planned_step = {
            "screen": scr,
            "kind": plan.kind,
            "target_xy": list(plan.target_xy) if plan.target_xy else None,
            "template_id": plan.template_id,
            "swipe_coords": list(plan.swipe_coords) if plan.swipe_coords else None,
            "is_claim": is_claim or self._pending_action_is_claim,
            "reason": plan.reason,
            "progressed": True,
        }
        return plan

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        frame = obs.snapshot.frame
        scr = obs.screen_id

        # 0. 「恭喜獲得」彈窗（雙重暗底防呆）與地心探險「掃蕩獎勵」彈窗秒關秒領！
        if scr == "sweep_reward_popup":
            self._pending_action_is_claim = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(360, 865),
                verify_roi=(160, 380, 400, 560),
                reason="[最佳路徑 #09] 點擊地心探險「掃蕩獎勵」綠色領取按鈕 (360,865)",
                check_blacklist=False,
            )

        if scr == "congrats_dismiss_popup":
            bot_mean = fast_gray_mean(frame[1100:1260, 40:680])
            if bot_mean < 65.0:
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 1135),
                    reason="關閉「獲得獎勵」展示彈窗，繼續清理當前紅點",
                    check_blacklist=False,
                )

        if scr == "diamond_donate_confirm_popup":
            return ActionPlan(kind="back", reason="攔截鑽石捐獻確認視窗，安全返回不花鑽石", check_blacklist=False)

        # 0b. 若剛從左側面板跳轉至晨曦島（生命之樹／晨曦回禮），收結晶後點右下返回主城
        if self._jumped_dawn_island and scr == "unknown":
            if self._dawn_taps < 3:
                pts = ((360, 520), (360, 620), (430, 520))
                px, py = pts[self._dawn_taps]
                self._dawn_taps += 1
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(px, py),
                    verify_roi=(180, 380, 360, 380),
                    poll_timeout_sec=0.55,
                    reason=f"[最佳路徑 #09] 晨曦島收取生命結晶／回禮氣泡 ({px},{py})",
                    check_blacklist=False,
                )
            self._jumped_dawn_island = False
            return ActionPlan(
                kind="tap_xy",
                target_xy=(655, 1215),
                expected_screen="main_city",
                poll_timeout_sec=2.4,
                reason="[最佳路徑 #09] 從晨曦島點擊右下返回主城",
                check_blacklist=False,
            )

        # 0c. 若剛從左側面板跳轉至「地心探險」：依序掃蕩「地下科研所 (155,690)」與「裝備鍛爐 (545,795)」底部大綠鈕 (360,1215)！
        if self._jumped_earth_core and scr in ("unknown", "labyrinth_map_screen"):
            if self._earth_core_stage == 0:
                self._earth_core_stage = 1
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(155, 690),
                    verify_roi=(40, 1000, 640, 260),
                    reason="[最佳路徑 #09] 進入地心探險「地下科研所」(155,690) 準備免費掃蕩",
                    check_blacklist=False,
                )
            if self._earth_core_stage in (1, 4):
                self._earth_core_stage += 1
                g_r = fast_color_excess_ratio(frame[1170:1260, 200:520], 1, 2, 28, 120)
                if g_r >= 0.25:
                    self._pending_action_is_claim = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(360, 1215),
                        verify_roi=(120, 360, 480, 560),
                        reason="[最佳路徑 #09] 點擊地心探險底部大綠鈕「掃蕩」(360,1215)",
                        check_blacklist=False,
                    )
                return ActionPlan(kind="tap_xy", target_xy=(48, 40), reason="此地心關卡無可掃蕩，點左上返回地圖", check_blacklist=False)
            if self._earth_core_stage in (2, 5):
                self._earth_core_stage += 1
                return ActionPlan(kind="tap_xy", target_xy=(48, 40), reason="[最佳路徑 #09] 返回地心探險地圖切換下一棟建築", check_blacklist=False)
            if self._earth_core_stage == 3:
                self._earth_core_stage = 4
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(545, 795),
                    verify_roi=(40, 1000, 640, 260),
                    reason="[最佳路徑 #09] 進入地心探險「裝備鍛爐」(545,795) 準備免費掃蕩",
                    check_blacklist=False,
                )
            self._jumped_earth_core = False
            return ActionPlan(kind="tap_xy", target_xy=(48, 40), expected_screen="main_city", reason="[最佳路徑 #09] 地心探險雙掃蕩完成，返回主城", check_blacklist=False)

        # 0d. 若剛從左側面板跳轉至「遊歷補給領取」：點右上「110/100 +」(624,42) -> 僅點上排綠色「免費領取」(575,595)，嚴禁碰下排 1000 鑽！
        if self._jumped_travel_supply and scr == "unknown":
            if self._travel_supply_stage == 0:
                self._travel_supply_stage = 1
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(624, 42),
                    verify_roi=(40, 420, 640, 440),
                    reason="[最佳路徑 #09] 點擊雪原遊歷右上「補給 +」(624,42) 開啟免費領取視窗",
                    check_blacklist=False,
                )
            if self._travel_supply_stage == 1:
                self._travel_supply_stage = 2
                g_r = fast_color_excess_ratio(frame[545:640, 490:665], 1, 2, 28, 120)
                if g_r >= 0.25:
                    self._pending_action_is_claim = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(575, 595),
                        verify_roi=(450, 520, 240, 140),
                        reason="[最佳路徑 #09] 點擊上排綠色「免費領取」10 遊歷補給 (575,595)（嚴禁碰下排 1000 鑽！）",
                        check_blacklist=False,
                    )
            self._jumped_travel_supply = False
            return ActionPlan(kind="back", reason="[最佳路徑 #09] 遊歷免費補給已處理完畢，返回主城", check_blacklist=False)

        # 1. 野外保護：退回主城再清紅點
        if scr == "world_map" and self.skip_world_intel:
            self.depth = 0
            return ActionPlan(
                kind="tap_template",
                template_id="btn_world_to_city",
                expected_screen="main_city",
                reason="從野外返回主城再執行紅點清理（保護燈塔情報）",
                check_blacklist=False,
            )

        # 2. 若回到主城：優先處理剛跳轉的倉庫懸浮氣泡，並結算剛才鎖定的紅點是否已真正消除！
        if scr == "main_city":
            if self._jumped_warehouse_from_sb:
                self._jumped_warehouse_from_sb = False
                self._pending_action_is_claim = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 515),
                    verify_roi=(240, 400, 240, 230),
                    poll_timeout_sec=0.70,
                    reason="[最佳路徑 #09] 點擊倉庫上方懸浮免費補給氣泡",
                    check_blacklist=False,
                )

            if self._locked_city_dot is not None:
                self._settle_city_dot_on_return(frame)

            # [#10~#12] 檢查主城是否出現「煉晶實驗室火晶提煉氣泡」（單輪只需檢查 1 次，省去每次回主城重跑多尺度比對）
            if not self._crystal_bubble_checked_this_run:
                self._crystal_bubble_checked_this_run = True
                bhit = self.fsm.city_cache.detect_city_bubble(frame, self.fsm.matcher, only_template="bubble_crystal_lab")
                if bhit is not None:
                    self.fsm.city_cache.mark_bubble_tapped(bhit.center, cooldown_sec=45.0)
                    self._reset_sub_handlers_for_new_dot()
                    self._pending_action_is_dive = True
                    self._pending_dive_from_main_city = True
                    return self._record_and_return(
                        scr,
                        ActionPlan(
                            kind="tap_xy",
                            target_xy=bhit.center,
                            expected_screen="crystal_lab_screen",
                            reason=f"[最佳路徑 #10] 偵測到煉晶實驗室火晶氣泡 {bhit.center}，進入提煉",
                            check_blacklist=False,
                        ),
                    )

        # 3. 單輪潛入次數上限收尾
        if self.dives_count >= self._max_dives:
            if scr == "main_city" or self.depth <= 0:
                return ActionPlan(
                    kind="done",
                    reason=(
                        f"本輪紅點巡檢完成（點擊 {len(self.dots_clicked)} 顆紅點、"
                        f"確認消除 {self.dots_cleared_count} 顆、領取 {self.rewards_claimed} 項免費獎勵）"
                    ),
                )
            self._pending_action_is_back = True
            return ActionPlan(kind="back", poll_timeout_sec=2.6, reason="已達單輪紅點巡檢上限，返回主城（v6.60 延至 2.6s 防二次連退）", check_blacklist=False)

        # 4. 子畫面：優先執行 15 大指定紅點的「零試探最佳路徑處理器」
        if scr != "main_city":
            # 若當前單顆紅點已試探超過上限步數，按返回鍵回主城結算換下一顆
            if self._locked_city_dot is not None and self._locked_dot_steps >= self.max_probe_per_dot:
                self._pending_action_is_back = True
                if scr == "unknown":
                    back_arrow = self.fsm.matcher.match_one(frame, "btn_universal_back_arrow")
                    if back_arrow.matched:
                        return ActionPlan(
                            kind="tap_xy",
                            target_xy=(max(44, back_arrow.center[0]), max(42, back_arrow.center[1])),
                            poll_timeout_sec=2.6,
                            reason=f"單顆紅點試探步數已達上限 ({self._locked_dot_steps}/{self.max_probe_per_dot})，點左上「←」安全退回（v6.60 延至 2.6s）",
                            check_blacklist=False,
                        )
                return ActionPlan(
                    kind="back",
                    poll_timeout_sec=2.6,
                    reason=f"單顆紅點試探步數已達上限 ({self._locked_dot_steps}/{self.max_probe_per_dot})，返回主城排入 5 分鐘重檢（v6.60 延至 2.6s）",
                    check_blacklist=False,
                )

            opt_plan = self._decide_optimal_subscreen(obs)
            if opt_plan is not None:
                return self._record_and_return(scr, opt_plan)

            # 未知常駐活動頁 5 分鐘重檢「dHash 視覺指紋 1 步早退」：
            # 若剛進子頁首幀指紋與上次空探（無免費領獎）完全相同（漢明距離 <= 5），且當前無任何免費領取鈕 -> 1 步秒退（省去 16 步空探！）
            if (
                scr == "unknown"
                and self.depth == 1
                and self._locked_city_dot is not None
                and not self._locked_first_sub_checked
                and not self._entered_chief_profile
                and not self._entered_deal_shop_cart
                and not self._chief_book_opened
                and self._drill_camp_stage == 0
                and not self._pet_adv_in_dispatch_popup
                and not self._pet_adv_in_select_popup
                and not self._jumped_dawn_island
                and not self._jumped_earth_core
                and not self._jumped_travel_supply
            ):
                self._locked_first_sub_checked = True
                cur_dhash = compute_ui_phash(frame)
                self._locked_first_sub_dhash = cur_dhash
                if self.fsm.path_optimizer.is_subpage_fingerprint_unchanged(
                    "main_city",
                    self._locked_city_dot,
                    cur_dhash,
                    max_hamming=6,
                ):
                    quick_claim = self._find_subscreen_free_claim(frame)
                    if quick_claim is None:
                        self._pending_action_is_back = True
                        back_arrow = self.fsm.matcher.match_one(frame, "btn_universal_back_arrow")
                        if back_arrow.matched:
                            return ActionPlan(
                                kind="tap_xy",
                                target_xy=(max(48, back_arrow.center[0]), max(44, back_arrow.center[1])),
                                expected_screen="main_city",
                                poll_timeout_sec=2.8,
                                reason="[指紋快檢早退] 5 分鐘重檢子頁首幀未變且無免費領獎鈕，點左上「←」(48,44) 1 步直退主城",
                                check_blacklist=False,
                            )
                        return ActionPlan(
                            kind="back",
                            expected_screen="main_city",
                            poll_timeout_sec=2.6,
                            reason="[指紋快檢早退] 5 分鐘重檢子頁首幀未變且無免費領獎鈕，1 步返回省去空探（v6.59 延至 2.6s 防二次連退彈退出視窗）",
                            check_blacklist=False,
                        )

            # 若該未知／活動紅點已有先前蒸餾成功的最佳序列（Optimal Replay Queue），直接重播下一步！
            while self._replay_queue:
                nxt = self._replay_queue.pop(0)
                r_kind = nxt.get("kind")
                if r_kind == "tap_xy" and nxt.get("target_xy"):
                    tx, ty = int(nxt["target_xy"][0]), int(nxt["target_xy"][1])
                    if bool(nxt.get("is_claim")):
                        self._pending_action_is_claim = True
                    return self._record_and_return(
                        scr,
                        ActionPlan(
                            kind="tap_xy",
                            target_xy=(tx, ty),
                            reason=f"[最佳路徑重播] 執行已學習最短步驟 ({tx},{ty})：{nxt.get('reason','')}",
                            check_blacklist=True,
                        ),
                    )
                if r_kind == "swipe" and nxt.get("swipe_coords"):
                    sc = tuple(int(v) for v in nxt["swipe_coords"])
                    return self._record_and_return(
                        scr,
                        ActionPlan(
                            kind="swipe",
                            swipe_coords=sc,  # type: ignore[arg-type]
                            reason=f"[最佳路徑重播] 執行已學習滑動步驟 {sc}",
                            check_blacklist=False,
                        ),
                    )

            # 通用子畫面免費領獎偵測（C2 彩色按鈕＋底部一鍵領取優先）
            if self.depth >= 1 and scr not in ("alliance_menu",):
                claim_hit = self._find_subscreen_free_claim(frame)
                if claim_hit is not None:
                    claim_xy, exp_roi, raw_txt = claim_hit
                    self._subscreen_claimed_pts.append(claim_xy)
                    self._pending_action_is_claim = True
                    return self._record_and_return(
                        scr,
                        ActionPlan(
                            kind="tap_xy",
                            target_xy=claim_xy,
                            blacklist_roi=exp_roi,
                            reason=f"[子頁免費領獎] 於 {scr} 點擊「{raw_txt}」{claim_xy}",
                            check_blacklist=True,
                        ),
                        is_claim=True,
                    )

        # 5. 深度達上限：退回上一層（優先點左上通用「←」避開不吃 BACK 之活動頁）
        if self.depth >= self._active_max_depth:
            self._pending_action_is_back = True
            if scr == "unknown":
                back_arrow = self.fsm.matcher.match_one(frame, "btn_universal_back_arrow")
                if back_arrow.matched:
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(max(44, back_arrow.center[0]), max(38, back_arrow.center[1])),
                        poll_timeout_sec=2.6,
                        reason=f"已達紅點探索深度上限 ({self.depth}/{self._active_max_depth})，點左上「←」返回上一層（v6.64 延至 2.6s）",
                        check_blacklist=False,
                    )
            return ActionPlan(
                kind="back",
                reason=f"已達紅點探索深度上限 ({self.depth}/{self._active_max_depth})，返回上一層",
                check_blacklist=False,
            )

        # 6. 執行雙階段 HSV 圓點＋寬型數字紅章偵測
        extra_ex = self._screen_exclusions(scr)
        raw_candidates, detect_ms = self.detector.detect(
            frame,
            extra_exclusions=extra_ex,
            strip_mode=("main_city" if scr == "main_city" else None),
        )
        opt_filtered = self.fsm.path_optimizer.sync_visible_dots_and_filter(scr, raw_candidates)
        candidates = [
            c
            for c in self._filter_persistent_cooldown(scr, opt_filtered)
            if not self.fsm.path_optimizer.is_tap_blackholed(scr, c.tap_xy)
        ]

        if scr == "main_city":
            nearest: Optional[RedDotCandidate] = None
            # 若當前仍有鎖定未消除完畢的主城紅點（如律令所多本政令），優先鎖定同一顆直到徹底消除！
            if self._locked_city_dot is not None:
                lx, ly = self._locked_city_dot
                for c in candidates:
                    if (c.center[0] - lx) ** 2 + (c.center[1] - ly) ** 2 <= 32 * 32:
                        nearest = c
                        break
                if nearest is None:
                    self._locked_city_dot = None

            if nearest is None:
                visited_city = self.visited_by_key.setdefault("scr:main_city", [])
                unvisited = [
                    c
                    for c in candidates
                    if all((c.center[0] - vx) ** 2 + (c.center[1] - vy) ** 2 > 28 * 28 for vx, vy in visited_city)
                ]
                # 排序規則：15 張使用者指定必檢紅點依序最優先 -> 歷史消除率高優先 -> 由上而下依序清理
                def _city_sort_key(cand: RedDotCandidate) -> Tuple[int, int, float, int]:
                    w_spec = match_watched_target_by_dot("main_city", cand.center)
                    if w_spec is not None:
                        return (0, w_spec.order_index, 0.0, cand.center[1])
                    return (
                        1,
                        0 if (cand.center[0] >= 500 and cand.center[1] <= 460) else 1,
                        -round(self.fsm.path_optimizer.dot_priority_score("main_city", cand.center), 1),
                        cand.center[1],
                    )

                unvisited.sort(key=_city_sort_key)
                nearest = unvisited[0] if unvisited else None
                if nearest is not None:
                    visited_city.append(nearest.center)
                    self._locked_city_dot = nearest.center
                    self._locked_dot_key = self.fsm.path_optimizer.dot_key("main_city", nearest.center)
                    w_match = match_watched_target_by_dot("main_city", nearest.center)
                    self._locked_dot_label = w_match.name if w_match else f"主城紅點{nearest.center}"
                    self._locked_dot_steps = 0
                    self._locked_dot_reentries = 0
                    self._raw_trace.clear()
                    self._reset_sub_handlers_for_new_dot()
                    self._rewards_at_dive_start = self.rewards_claimed
                    # 載入先前針對此紅點蒸餾成功的最佳重播序列（若存在）
                    if self._optimal_store is not None and w_match is None:
                        learned_steps = self._optimal_store.get_valid_learned_steps(self._locked_dot_key)
                        if learned_steps:
                            self._replay_queue = list(learned_steps[1:]) if len(learned_steps) > 1 else []
                            self._used_replay_on_locked = True
                        else:
                            self._replay_queue = []
                            self._used_replay_on_locked = False
        else:
            if scr and scr != "unknown":
                self.screen_entry_depth.setdefault(scr, self.depth)
                visited_sub = self.visited_by_key.setdefault(f"scr:{scr}", [])
            else:
                visited_sub = self._unknown_visited
            # v6.40/v6.41 實圖修復 (042826/053908/053920/062330)：過濾所有 unknown 畫面頂部「已選中的白底分頁紅點」（85<=cy<=155 且左下底色亮白 mean>=210），
            # 不限 _entered_from_top_right_event（重啟或巡檢中途起手在活動頁亦生效），保留未選中之深色紅點分頁！
            if scr == "unknown" and candidates:
                filtered_cands = []
                fh_f, fw_f = frame.shape[:2]
                for cand in candidates:
                    ccx, ccy = cand.center
                    # v6.48 安全防護 (131115)：寵物獸欄流程內嚴禁誤觸右下「洗炼」頁籤紅點 (x>=360, y>=1170)，避免消耗囤積洗煉石或彈出「洗炼提醒」卡返回鍵！
                    if self._pet_went_beast_cage and ccx >= 360 and ccy >= 1170:
                        continue
                    # v6.57 實圖熱修 (222119_357 / 223645_055)：排除「豐收與歡宴／豐穰領主」人物領口紅色飾扣 (378,383)，消除每 5 分鐘假紅點點擊警告！
                    if self._entered_from_top_right_event and 340 <= ccx <= 415 and 345 <= ccy <= 420:
                        hdr_h = self.fsm.ocr.normalize_zh(
                            self.fsm.ocr.read_roi_text(frame, (85, 12, 320, 56), single_line=True, allow_det_fallback=False).text
                        )
                        if "丰收与欢宴" in hdr_h or "丰穰" in hdr_h:
                            continue
                    # v6.60 實圖熱修 (013806_870)：排除「超值活动 -> 神秘藏宝室」純課金 0/5 寶箱 (565..655, 255..345) 與右上紅感嘆號 (640..715, 95..165)，保留頂部其他頁籤！
                    if (565 <= ccx <= 655 and 255 <= ccy <= 345) or (640 <= ccx <= 715 and 95 <= ccy <= 165):
                        sub_hdr = self.fsm.ocr.normalize_zh(
                            self.fsm.ocr.read_roi_text(frame, (30, 195, 340, 75), single_line=True, allow_det_fallback=False).text
                        )
                        if "神秘藏宝室" in sub_hdr or "藏宝室" in sub_hdr:
                            continue
                    if 85 <= ccy <= 155:
                        tx0 = max(0, ccx - 58)
                        tx1 = max(tx0 + 4, min(fw_f, ccx - 12))
                        ty0 = max(0, min(fh_f - 4, ccy + 8))
                        ty1 = min(fh_f, ty0 + 34)
                        if fast_gray_mean(frame[ty0:ty1, tx0:tx1]) >= 210.0:
                            continue
                    filtered_cands.append(cand)
                candidates = filtered_cands
            nearest = self.detector.pick_nearest(
                candidates=candidates,
                ref_xy=self.last_ref_xy,
                visited_points=visited_sub,
                visit_radius_px=26.0,
            )
            if nearest is not None:
                visited_sub.append(nearest.center)

        # v6.31 實圖修復 (203608_206)：攔截「规则说明／玩法说明」彈窗（內文紅字數字 20/6/40/15/16/5 會被誤當紅點連點 12 次），直接點右上 X (663,178) 關閉！
        if scr == "unknown" and self.depth >= 1 and self.fsm.ocr.has_dark_modal_backdrop(frame):
            modal_hdr = self.fsm.ocr.normalize_zh(
                self.fsm.ocr.read_roi_text(frame, (210, 145, 300, 65), single_line=True, allow_det_fallback=False).text
            )
            if any(k in modal_hdr for k in ("规则说明", "玩法说明", "活动规则", "帮助说明")):
                return self._record_and_return(
                    scr,
                    ActionPlan(
                        kind="tap_xy",
                        target_xy=(663, 178),
                        poll_timeout_sec=2.2,
                        reason=f"[v6.31 規則彈窗秒關] 偵測到「{modal_hdr}」純說明視窗（防誤點紅字數字），直接點右上 X (663,178) 關閉",
                        check_blacklist=False,
                    ),
                )

        if nearest is not None:
            # v6.33 實圖安全防護 (224717_382)：常規活動「峽谷會戰」底部藍色「編隊」紅點屬禁區，嚴禁點擊並直接跳往下個活動分頁
            if scr == "unknown" and self.depth >= 1 and nearest.center[1] >= 1060 and self._entered_from_top_right_event:
                chk_hdr = self.fsm.ocr.normalize_zh(
                    self.fsm.ocr.read_roi_text(frame, (25, 200, 260, 62), single_line=True, allow_det_fallback=False).text
                )
                chk_btn = self.fsm.ocr.normalize_zh(
                    self.fsm.ocr.read_roi_text(frame, (210, 1135, 300, 90), single_line=True, allow_det_fallback=False).text
                )
                if "峡谷会战" in chk_hdr or "编队" in chk_btn:
                    nearest = None
        if nearest is not None:
            if scr == "main_city":
                cx, cy = nearest.center
                self._entered_deal_shop_cart = (cx >= 680 and cy <= 80)
                self._entered_from_top_right_event = (cx >= 520 and 85 <= cy <= 460)
                self._entered_chief_profile = (cx <= 125 and cy <= 90)
                if self._entered_chief_profile:
                    self._chief_profile_stage = 0
                    self._active_max_depth = 3
                else:
                    self._active_max_depth = self.max_depth
                self._pending_dive_from_main_city = True
            else:
                self._pending_dive_from_main_city = False
                self.last_ref_xy = nearest.tap_xy

            self._pending_action_is_dive = True
            self.dots_clicked.append(
                {
                    "screen": scr,
                    "depth": self.depth,
                    "dot_center": list(nearest.center),
                    "tap_xy": list(nearest.tap_xy),
                    "area": nearest.area,
                    "circularity": nearest.circularity,
                    "detect_ms": round(detect_ms, 2),
                }
            )

            snap_rule = self.fsm.path_optimizer.snap_red_dot_to_anchor(scr, nearest.center)
            if snap_rule is not None:
                # v6.61+v6.63 實圖熱修：吸附／直達至側欄、統帥、英雄、聯盟、寵物、領主指令、背包、商店與右上活動頁時延至 2.4~2.6s，消除假逾時與連點漂移！
                if snap_rule.expected_screen in (
                    "left_sidebar",
                    "vip_screen",
                    "heroes_screen",
                    "alliance_menu",
                    "pet_skill_popup",
                    "chief_order_screen",
                    "bag_screen",
                    "nomadic_shop_screen",
                ):
                    snap_timeout = 2.6
                elif self._entered_from_top_right_event:
                    snap_timeout = 2.4
                else:
                    snap_timeout = 1.8
                if snap_rule.template_id and self.fsm.matcher.match_one(frame, snap_rule.template_id).matched:
                    return self._record_and_return(
                        scr,
                        ActionPlan(
                            kind="tap_template",
                            template_id=snap_rule.template_id,
                            expected_screen=snap_rule.expected_screen,
                            poll_timeout_sec=snap_timeout,
                            reason=f"[最佳路徑吸附] {snap_rule.label} ({snap_rule.template_id}, {detect_ms:.1f}ms)",
                            check_blacklist=False,
                        ),
                    )
                if snap_rule.exact_tap_xy is not None:
                    return self._record_and_return(
                        scr,
                        ActionPlan(
                            kind="tap_xy",
                            target_xy=snap_rule.exact_tap_xy,
                            expected_screen=snap_rule.expected_screen,
                            poll_timeout_sec=snap_timeout,
                            reason=f"[最佳路徑直達] {snap_rule.label} -> {snap_rule.exact_tap_xy} ({detect_ms:.1f}ms)",
                            check_blacklist=False,
                        ),
                    )

            return self._record_and_return(
                scr,
                ActionPlan(
                    kind="tap_xy",
                    target_xy=nearest.tap_xy,
                    reason=f"[深度 {self.depth}/{self.max_depth}] 試探點擊紅點 {nearest.center} -> {nearest.tap_xy}",
                    check_blacklist=True,
                ),
            )

        # 7. 右上活動專頁最佳路徑與 4 步小幅橫滑試探（涵蓋夢境尋憶、銀霜商鋪、超值活動、常規活動、登入好禮、兵器聯賽、釣魚錦標賽、豐收與歡宴！）
        if self.depth >= 1 and self._entered_from_top_right_event:
            # 標題帶 (18, 178, 420, 50) ＋ 頂部主標題 (85, 12, 320, 56) 合併快取（v6.40 確保固定 3 分頁「冰封的宝藏／丰收与欢宴」100% 命中不空滑！）
            title_roi = (18, 178, 420, 50)
            t_crop = frame[178:228, 18:438]
            t_dig = t_crop[::4, ::6].tobytes() if t_crop.size > 0 else b""
            if t_dig and t_dig == self._ev_title_cache_digest:
                ev_title = self._ev_title_cache_val
            else:
                sub_title = self.fsm.ocr.normalize_zh(
                    self.fsm.ocr.read_roi_text(frame, title_roi, single_line=True, allow_det_fallback=False).text
                )
                hdr_title = self.fsm.ocr.normalize_zh(
                    self.fsm.ocr.read_roi_text(frame, (85, 12, 320, 56), single_line=True, allow_det_fallback=False).text
                )
                ev_title = f"{hdr_title} {sub_title}".strip()
                self._ev_title_cache_digest = t_dig
                self._ev_title_cache_val = ev_title

            # 誤入系統「遊戲設置」或純課金禮包專頁（如丰年祝福礼包）立即 1 步秒退，絕不浪費橫滑與捲動！
            if any(k in ev_title for k in ("游戏设置", "祝福礼包", "特惠礼包", "直购")):
                self._pending_action_is_back = True
                return ActionPlan(
                    kind="back",
                    expected_screen="main_city",
                    reason=f"[秒退保護] 偵測到非免費活動／系統頁「{ev_title}」，立即返回主城",
                    check_blacklist=False,
                )

            # 銀行「存储」為鑽石定存，依零鑽石紅線絕對跳過不碰！
            if "银行" not in ev_title:
                # 7a) 輝煌城邦禮包「每日獎勵」藍寶箱 (645,420) -> 彈窗左側綠「領取」(170,800) (+100免費鑽！)
                if "辉煌城邦" in ev_title and has_red_badge(frame, (648, 370, 58, 55), min_pixels=8) and "ve_daily" not in self._event_special_done:
                    self._event_special_done.append("ve_daily")
                    return self._record_and_return(
                        scr,
                        ActionPlan(kind="tap_xy", target_xy=(645, 420), reason="[最佳路徑 #18] 點擊輝煌城邦「每日獎勵」藍寶箱領免費 100 鑽", check_blacklist=False),
                    )
                # 7b) 征程的寶藏「可領取」免費木寶箱 (110, 360)
                if "征程" in ev_title and has_red_badge(frame, (118, 305, 58, 55), min_pixels=8) and "ve_journey" not in self._event_special_done:
                    self._event_special_done.append("ve_journey")
                    self._pending_action_is_claim = True
                    return self._record_and_return(
                        scr,
                        ActionPlan(kind="tap_xy", target_xy=(110, 360), reason="[最佳路徑 #18] 點擊征程的寶藏左上免費「可領取」木寶箱", check_blacklist=False),
                        is_claim=True,
                    )
                # 7c) 銀霜商鋪 50 里程碑 (+3000鑽) 與 銀貝「+」隱藏免費禮包
                if "银霜商铺" in ev_title:
                    if "sf_50" not in self._event_special_done:
                        self._event_special_done.append("sf_50")
                        self._pending_action_is_claim = True
                        return self._record_and_return(
                            scr,
                            ActionPlan(kind="tap_xy", target_xy=(195, 470), reason="[最佳路徑 #17] 檢查並領取銀霜商鋪 50 里程碑 (3x1000 免費鑽)", check_blacklist=False),
                            is_claim=True,
                        )
                    if has_red_badge(frame, (175, 585, 52, 50), min_pixels=8) and "sf_plus" not in self._event_special_done:
                        self._event_special_done.append("sf_plus")
                        return self._record_and_return(
                            scr,
                            ActionPlan(kind="tap_xy", target_xy=(195, 615), reason="[最佳路徑 #17] 點擊銀霜商鋪「+」紅點領取隱藏免費銀貝禮包", check_blacklist=False),
                        )
                # 7d) 尋夢漫遊記／繽紛冬日派對 免費通行證第 1 欄發光格 (202, 772)
                if any(k in ev_title for k in ("寻梦", "缤纷冬日", "漫游")) and "bp_box" not in self._event_special_done:
                    self._event_special_done.append("bp_box")
                    self._pending_action_is_claim = True
                    return self._record_and_return(
                        scr,
                        ActionPlan(kind="tap_xy", target_xy=(202, 772), reason="[最佳路徑 #15] 點擊免費通行證第 1 欄發光領獎格 (202,772)", check_blacklist=False),
                        is_claim=True,
                    )
                # 7e) v6.17 實圖修復：登錄好禮左側「免費」欄 (x=138) 動態偵測第 1/2/3 日發光金框格 (y=632, 825, 1020)，自動領取 +100 免費鑽與加速（跳過已打綠勾與未解鎖，絕不碰右側史詩付費欄與 ¥6.00！）
                # v6.51 Benchmark AR3a：改為 3x116x116 局部 BGR2HSV＋TLS dst=＋cv2.inRange＋countNonZero 環差集（634.88->44.27ms 快 14.34x、誤差 0.00）
                if "登录好礼" in ev_title:
                    l7_buf = getattr(_PET_HSV_TLS, "l7_buf", None)
                    if l7_buf is None:
                        l7_buf = (
                            np.empty((116, 116, 3), dtype=np.uint8),
                            np.empty((116, 116), dtype=np.uint8),
                            np.empty((66, 66), dtype=np.uint8),
                        )
                        _PET_HSV_TLS.l7_buf = l7_buf
                    ohsv, gmask, cmask = l7_buf
                    fh_l7, fw_l7 = frame.shape[:2]
                    ring_area = float(116 * 116 - 88 * 88)
                    inner_area = float(66 * 66)
                    for slot_idx, slot_cy in enumerate((632, 825, 1020)):
                        slot_key = f"login7_box_{slot_idx}"
                        if slot_key in self._event_special_done:
                            continue
                        if slot_cy - 58 < 0 or slot_cy + 58 > fh_l7 or fw_l7 < 196:
                            continue
                        cv2.cvtColor(frame[slot_cy - 58 : slot_cy + 58, 80:196], cv2.COLOR_BGR2HSV, dst=ohsv)
                        cv2.inRange(ohsv, _L7_GOLD_LO, _L7_GOLD_HI, dst=gmask)
                        gold_r = float(cv2.countNonZero(gmask) - cv2.countNonZero(gmask[14:-14, 14:-14])) / ring_area
                        cv2.inRange(ohsv[25:-25, 25:-25], _L7_CHK_LO, _L7_CHK_HI, dst=cmask)
                        chk_g = float(cv2.countNonZero(cmask)) / inner_area
                        if gold_r >= 0.030 and chk_g < 0.08:
                            self._event_special_done.append(slot_key)
                            self._pending_action_is_claim = True
                            return self._record_and_return(
                                scr,
                                ActionPlan(
                                    kind="tap_xy",
                                    target_xy=(138, slot_cy),
                                    verify_roi=(60, slot_cy - 70, 180, 140),
                                    poll_timeout_sec=1.35,
                                    reason=f"[最佳路徑 #18] 偵測到登錄好禮免費欄第 {slot_idx + 1} 格金框可領 (138,{slot_cy}, gold={gold_r:.3f})，安全領取免費獎勵",
                                    check_blacklist=False,
                                ),
                                is_claim=True,
                            )
                # 7f) 凍土之王／豐收與歡宴／全軍參戰 筆記本紅點 & 瘋狂的喬伊「更多獎勵」(360, 1190)
                if "冻土之王" in ev_title and has_red_badge(frame, (635, 560, 62, 62), min_pixels=8) and "re_frost" not in self._event_special_done:
                    self._event_special_done.append("re_frost")
                    return self._record_and_return(scr, ActionPlan(kind="tap_xy", target_xy=(655, 595), reason="[最佳路徑 #16] 點擊凍土之王筆記本紅點消除通知", check_blacklist=False))
                if ("丰收与欢宴" in ev_title or "丰穰" in ev_title) and has_red_badge(frame, (635, 560, 62, 62), min_pixels=8) and "re_harvest" not in self._event_special_done:
                    self._event_special_done.append("re_harvest")
                    return self._record_and_return(scr, ActionPlan(kind="tap_xy", target_xy=(658, 598), reason="[v6.57 最佳路徑 #16] 點擊豐收與歡宴積分筆記本紅點消除通知", check_blacklist=False))
                if "全军参战" in ev_title and has_red_badge(frame, (630, 500, 62, 62), min_pixels=8) and "re_allout" not in self._event_special_done:
                    self._event_special_done.append("re_allout")
                    return self._record_and_return(scr, ActionPlan(kind="tap_xy", target_xy=(648, 535), reason="[最佳路徑 #16] 點擊全軍參戰筆記本紅點消除通知", check_blacklist=False))
                if "乔伊" in ev_title and has_red_badge(frame, (460, 1135, 65, 55), min_pixels=8) and "re_joe" not in self._event_special_done:
                    self._event_special_done.append("re_joe")
                    return self._record_and_return(scr, ActionPlan(kind="tap_xy", target_xy=(360, 1190), reason="[最佳路徑 #16] 點擊瘋狂的喬伊底部「更多獎勵」(360,1190)", check_blacklist=False))

            # 小步 4 次橫滑頂部活動分頁列（v6.39+v6.65 嚴格限定 scr != 'main_city' 杜絕防呆回城後對主城空滑，並略過固定 3 分頁活動含冰火戰歌聯賽）
            if (
                scr != "main_city"
                and self.depth == 1
                and self._tab_bar_swipes < 4
                and not any(k in ev_title for k in ("冰封的宝藏", "寻宝特训", "秘宝商行", "丰收与欢宴", "喀莎的许愿屋", "冰火战歌", "战歌联赛"))
            ):
                self._tab_bar_swipes += 1
                self._unknown_visited.clear()
                self._subscreen_claimed_pts.clear()
                return self._record_and_return(
                    scr,
                    ActionPlan(
                        kind="swipe",
                        swipe_coords=(520, 125, 180, 125, 460),
                        verify_roi=(30, 80, 660, 120),
                        poll_timeout_sec=1.35,
                        reason=f"頂部活動分頁列小步向左橫滑 (第 {self._tab_bar_swipes}/4 步)，絕不遺漏中間紅點分頁",
                        check_blacklist=False,
                    ),
                )
            # v6.49+v6.65 實圖熱修：略過「冰封的宝藏／喀莎的许愿屋／丰收与欢宴／冰火战歌」等靜態九宮格／不可捲動活動頁，消除無效縱滑警告！
            if (
                scr != "main_city"
                and self.depth == 1
                and not self._content_scrolled
                and not any(k in ev_title for k in ("冰封的宝藏", "喀莎的许愿屋", "丰收与欢宴", "冰火战歌", "战歌联赛"))
            ):
                self._content_scrolled = True
                self._subscreen_claimed_pts.clear()
                return self._record_and_return(
                    scr,
                    ActionPlan(
                        kind="swipe",
                        swipe_coords=(360, 860, 360, 340, 420),
                        verify_roi=(40, 260, 640, 760),
                        reason="活動內容區向上捲動，試探下方隱藏免費領取按鈕",
                        check_blacklist=False,
                    ),
                )

        # 8. 該子畫面已無未處理項目：退回上一層（v6.25 嚴禁在 main_city 因殘留深度誤發 BACK 觸發退出彈窗！並延長主選單返回等待至 3.0s）
        if scr == "main_city" and self.depth > 0:
            self.depth = 0
        if scr != "main_city":
            self._pending_action_is_back = True
            if scr in ("chief_profile_screen", "alliance_menu"):
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(48, 44),
                    expected_screen="main_city",
                    poll_timeout_sec=3.0,
                    reason=f"畫面 {scr} 已巡檢完畢，點左上「←」(48,44) 返回主城（v6.25 延長轉場 3.0s，杜絕 BACK 失效與退出彈窗）",
                    check_blacklist=False,
                )
            if scr == "unknown" and not self.fsm.matcher.matches_screen(frame, "main_city"):
                back_arrow = self.fsm.matcher.match_one(frame, "btn_universal_back_arrow")
                if back_arrow.matched:
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(max(44, back_arrow.center[0]), max(42, back_arrow.center[1])),
                        poll_timeout_sec=2.6,
                        reason=f"畫面 {scr} (深度 {self.depth}) 已巡檢完畢，點左上「←」安全返回上一層（v6.50 延長至 2.6s 並護主城防穿透領主頭像）",
                        check_blacklist=False,
                    )
                # v6.53+v6.63 實圖熱修 (184437_055, 044527_787)：豐收與歡宴／冰封的寶藏／冰火戰歌聯賽等換膚活動頁左上「←」為換膚箭頭，
                # 改直點 (46,38) 並等 2.8s 返回主城，杜絕連發 Android BACK 彈出退出遊戲確認窗！
                if self._entered_from_top_right_event and any(
                    k in self._ev_title_cache_val for k in ("丰收与欢宴", "喀莎的许愿屋", "丰稔的乐章", "冰封的宝藏", "冰火战歌", "战歌联赛")
                ):
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(46, 38),
                        expected_screen="main_city",
                        poll_timeout_sec=2.8,
                        reason=f"[v6.63 換膚活動安全退場] 點擊左上換膚「←」(46,38) 返回主城，杜絕 BACK 觸發退出彈窗",
                        check_blacklist=False,
                    )
                # v6.63 實圖根因修復 (044527_787)：depth==0 落於未知活動頁（如冰火戰歌聯賽，白箭頭像素=1223）時，
                # 若左上 (10,12,72,50) 存在顯著亮白箭頭，直點 (46,38) 並鎖定 expected_screen="main_city" 退場，杜絕 3 秒內連發 6 次 BACK 觸發退出窗！
                if self.depth == 0:
                    _tl = frame[12:62, 10:82]
                    if _tl.size > 0:
                        _tl_hsv = cv2.cvtColor(_tl, cv2.COLOR_BGR2HSV)
                        _tl_white = cv2.countNonZero(
                            cv2.inRange(_tl_hsv, _TL_WHITE_LO, _TL_WHITE_HI)
                        )
                        if _tl_white >= 650:
                            return ActionPlan(
                                kind="tap_xy",
                                target_xy=(46, 38),
                                expected_screen="main_city",
                                poll_timeout_sec=2.8,
                                reason=f"[v6.63 未知活動白箭頭安全退場] 左上偵測到換膚返回箭頭 (white={_tl_white}px)，直點 (46,38) 回主城杜絕連發 BACK",
                                check_blacklist=False,
                            )
            return ActionPlan(
                kind="back",
                expected_screen="main_city" if (scr == "unknown" and self.depth == 0) else None,
                poll_timeout_sec=2.8 if (scr == "unknown" and self.depth == 0) else 2.6,
                reason=f"畫面 {scr} (深度 {self.depth}) 已巡檢完畢，返回上一層驗證紅點消除狀態（v6.63 深度 0 鎖定等主城落地防淡出連發 BACK）",
                check_blacklist=False,
            )

        return ActionPlan(
            kind="done",
            reason=(
                f"主城與 15 大必檢紅點本輪依序消除完畢（點擊 {len(self.dots_clicked)} 顆、"
                f"確認消除 {self.dots_cleared_count} 顆、領取 {self.rewards_claimed} 項免費獎勵）"
            ),
        )
