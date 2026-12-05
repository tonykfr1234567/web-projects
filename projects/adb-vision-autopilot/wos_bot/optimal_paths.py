"""《無盡冬日》15 大指定紅點最佳點擊路徑知識庫與動態路徑蒸餾引擎（wos_bot/optimal_paths.py）。

功能職責：
1. 內建經實機逐一驗證的 15 張使用者指定紅點／氣泡「最佳零試探點擊路徑（Optimal Click Paths）」。
2. 支援執行期「單一紅點鎖定探索 -> 消除成功後自動剔除無效點擊 -> 蒸餾保存最短路徑」至
   `screen_graph/optimal_red_dot_paths.json`（離線打包與跨電腦同步共用）。
3. 嚴格遵守每 5 分鐘（300 秒）全員巡檢保證與「零鑽石／零現金／不開戰鬥寵物技能」安全鐵律。
"""

from __future__ import annotations

import json
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


@dataclass
class OptimalStep:
    """單步最佳動作描述。"""

    kind: str  # 'tap_xy' | 'tap_template' | 'swipe' | 'back' | 'macro'
    target_xy: Optional[Tuple[int, int]] = None
    template_id: str = ""
    swipe_coords: Optional[Tuple[int, int, int, int, int]] = None
    macro_name: str = ""
    note: str = ""


@dataclass
class WatchedDotSpec:
    """使用者指定每 5 分鐘必檢紅點規格（對應 15 張實機截圖）。"""

    slot_id: str
    order_index: int
    name: str
    screen_id: str
    dot_roi: Tuple[int, int, int, int]      # 檢查紅點是否存在的局部 ROI (x, y, w, h)
    entry_xy: Tuple[int, int]               # 進入該功能的精準按鈕座標
    entry_template: str = ""                # 若有高可靠度模板則優先用模板點擊
    expected_screen: str = ""
    handler_macro: str = ""                 # 對應內建最佳路徑巨集處理器名稱
    max_patrol_interval_sec: float = 300.0  # 強制最長 5 分鐘巡檢一次


# 依序對應 範例 15 張紅點與煉晶實驗室截圖 ＋ 全主城 18 大實機破解最短路徑（720x1280 實測精準座標）
WATCHED_15_TARGETS: Tuple[WatchedDotSpec, ...] = (
    WatchedDotSpec(
        slot_id="img00_chief_profile_charms",
        order_index=0,
        name="左上「領主頭像」點讚紅點與零鑽石寶石升級 (86,9)",
        screen_id="main_city",
        dot_roi=(62, 0, 48, 38),
        entry_xy=(65, 45),
        handler_macro="macro_chief_profile_charms",
    ),
    WatchedDotSpec(
        slot_id="img13_vip_commander",
        order_index=1,
        name="頂部「統帥 VIP」連續登錄日曆與免費領取 (580,825) (#13)",
        screen_id="main_city",
        dot_roi=(545, 36, 42, 40),
        entry_xy=(515, 58),
        handler_macro="macro_vip_commander",
    ),
    WatchedDotSpec(
        slot_id="img14_deal_shop_cart",
        order_index=2,
        name="右上「橘色購物車商城」免費木寶箱＋橫滑 (560,138->80,138) 每日特惠銀寶箱 (86,420) (#14)",
        screen_id="main_city",
        dot_roi=(688, 36, 32, 40),
        entry_xy=(685, 58),
        handler_macro="macro_deal_shop_cart",
    ),
    WatchedDotSpec(
        slot_id="img15_dream_cat_event",
        order_index=3,
        name="右上「夢境尋憶／繽紛刨冰鋪／活動首格」免費通行證格 (202,772) 與每日任務 (#15)",
        screen_id="main_city",
        dot_roi=(560, 102, 44, 42),
        entry_xy=(558, 145),
        handler_macro="macro_top_right_event",
    ),
    WatchedDotSpec(
        slot_id="img16_reg_events",
        order_index=4,
        name="右上「常規活動」凍土之王／全軍參戰筆記本紅點與瘋狂的喬伊更多獎勵",
        screen_id="main_city",
        dot_roi=(668, 102, 48, 44),
        entry_xy=(665, 145),
        handler_macro="macro_reg_events",
    ),
    WatchedDotSpec(
        slot_id="img17_silverfrost_shop",
        order_index=5,
        name="右上「銀霜商鋪」盈途輕歌綠領取＋50里程碑 (195,470,+3000鑽)＋免費銀貝禮包 (195,615->512,354)",
        screen_id="main_city",
        dot_roi=(560, 195, 48, 46),
        entry_xy=(558, 240),
        handler_macro="macro_silverfrost_shop",
    ),
    WatchedDotSpec(
        slot_id="img18_val_events",
        order_index=6,
        name="右上「超值活動」輝煌城邦每日獎勵 (+100鑽)＋征程木寶箱 (110,360)＋正中靶心簽到＋英雄集結",
        screen_id="main_city",
        dot_roi=(668, 195, 48, 46),
        entry_xy=(665, 240),
        handler_macro="macro_val_events",
    ),
    WatchedDotSpec(
        slot_id="img10_11_12_crystal_lab",
        order_index=7,
        name="主城「煉晶實驗室」火晶氣泡 -> 普通提煉 ＋ 每日特惠超級提煉1次 (#10~#12)",
        screen_id="main_city",
        dot_roi=(16, 130, 490, 860),  # 透過 bubble_crystal_lab 多尺度氣泡模板偵測
        entry_xy=(52, 855),
        entry_template="bubble_crystal_lab",
        expected_screen="crystal_lab_screen",
        handler_macro="macro_crystal_lab",
    ),
    WatchedDotSpec(
        slot_id="img09_left_sidebar",
        order_index=8,
        name="左側「佇列總覽面板」倉庫補給＋生命之樹＋地心探險雙掃蕩 (360,1215)＋遊歷補給 (624,42->575,595) (#09)",
        screen_id="main_city",
        dot_roi=(10, 485, 42, 48),
        entry_xy=(18, 535),
        entry_template="btn_left_sidebar_open",
        expected_screen="left_sidebar",
        handler_macro="macro_left_sidebar",
    ),
    WatchedDotSpec(
        slot_id="img01_pet_skills_adv",
        order_index=9,
        name="右側「寵物腳印」和平內政技能＋聯盟寶藏 (360,1085)＋全自動橘/紫/藍寶箱尋寶派遣 (360,1050->360,1005) (#01)",
        screen_id="main_city",
        dot_roi=(672, 810, 42, 42),
        entry_xy=(668, 862),
        handler_macro="macro_pet_skills_and_adv",
    ),
    WatchedDotSpec(
        slot_id="img02_chief_orders",
        order_index=10,
        name="右側「律令所（領主指令）」滿意度政令頒布 (#02)",
        screen_id="main_city",
        dot_roi=(672, 902, 42, 42),
        entry_xy=(668, 954),
        handler_macro="macro_chief_orders",
    ),
    WatchedDotSpec(
        slot_id="img03_mail_inbox",
        order_index=11,
        name="右側「郵件」分頁巡檢與一鍵已讀領取 (#03)",
        screen_id="main_city",
        dot_roi=(670, 996, 46, 44),
        entry_xy=(667, 1047),
        entry_template="btn_mail",
        expected_screen="mail_screen",
        handler_macro="macro_mail_inbox",
    ),
    WatchedDotSpec(
        slot_id="img08_bottom_explore",
        order_index=12,
        name="底部「探險」掛機收益寶箱領取 (#08)",
        screen_id="main_city",
        dot_roi=(72, 1168, 52, 44),
        entry_xy=(62, 1235),
        entry_template="anchor_main_nav_explore",
        expected_screen="explore_screen",
        handler_macro="macro_explore_chest",
    ),
    WatchedDotSpec(
        slot_id="img07_bottom_heroes",
        order_index=13,
        name="底部「英雄」免費單抽＋積分寶箱 (658,448)＋特訓營空位自動放 1 級英雄 (#07)",
        screen_id="main_city",
        dot_roi=(192, 1168, 52, 44),
        entry_xy=(182, 1235),
        entry_template="nav_heroes",
        expected_screen="heroes_screen",
        handler_macro="macro_heroes_free",
    ),
    WatchedDotSpec(
        slot_id="img06_bottom_bag",
        order_index=14,
        name="底部「背包」新獲得道具分頁紅點消除 (#06)",
        screen_id="main_city",
        dot_roi=(308, 1168, 50, 44),
        entry_xy=(305, 1235),
        entry_template="nav_bag",
        handler_macro="macro_bag_tabs",
    ),
    WatchedDotSpec(
        slot_id="img05_bottom_shop",
        order_index=15,
        name="底部「商店」游蕩商人零鑽白框＋12次免費刷新＋神秘商店10次免費刷新＋地心商店分頁 (#05)",
        screen_id="main_city",
        dot_roi=(422, 1168, 52, 44),
        entry_xy=(418, 1235),
        entry_template="nav_shop",
        handler_macro="macro_bottom_shop",
    ),
    WatchedDotSpec(
        slot_id="img04_bottom_alliance",
        order_index=16,
        name="底部「聯盟」互助＋戰利品 (360,1185)＋盟友贈禮右側一鍵領取 (595,1185)＋科技捐獻 (#04)",
        screen_id="main_city",
        dot_roi=(535, 1166, 68, 48),
        entry_xy=(534, 1235),
        entry_template="nav_alliance",
        expected_screen="alliance_menu",
        handler_macro="macro_alliance_full",
    ),
)


@dataclass
class LearnedDotPath:
    """從實機探索成功消除紅點後蒸餾出的最短點擊序列。"""

    dot_key: str
    label: str
    steps: List[Dict[str, Any]] = field(default_factory=list)
    clear_count: int = 0
    fail_count: int = 0
    avg_steps: float = 0.0
    updated_at: float = 0.0


class OptimalPathStore:
    """管理預設最佳路徑與動態蒸餾學習到的紅點最佳消除序列。"""

    def __init__(self, json_path: Path) -> None:
        self.json_path = json_path
        self.learned: Dict[str, LearnedDotPath] = {}
        self.load()

    def load(self) -> None:
        if not self.json_path.exists():
            return
        try:
            raw = json.loads(self.json_path.read_text(encoding="utf-8"))
            items = raw.get("learned_paths") or {}
            for k, v in items.items():
                if isinstance(v, dict):
                    self.learned[k] = LearnedDotPath(
                        dot_key=str(v.get("dot_key", k)),
                        label=str(v.get("label", k)),
                        steps=list(v.get("steps") or []),
                        clear_count=int(v.get("clear_count", 0)),
                        fail_count=int(v.get("fail_count", 0)),
                        avg_steps=float(v.get("avg_steps", 0.0)),
                        updated_at=float(v.get("updated_at", 0.0)),
                    )
        except Exception:
            pass

    def save(self) -> None:
        try:
            self.json_path.parent.mkdir(parents=True, exist_ok=True)
            payload = {
                "version": 3,
                "patrol_interval_sec": 300,
                "watched_targets_count": len(WATCHED_15_TARGETS),
                "watched_targets": [
                    {
                        "slot_id": w.slot_id,
                        "order_index": w.order_index,
                        "name": w.name,
                        "dot_roi": list(w.dot_roi),
                        "entry_xy": list(w.entry_xy),
                        "entry_template": w.entry_template,
                        "handler_macro": w.handler_macro,
                        "max_patrol_interval_sec": w.max_patrol_interval_sec,
                    }
                    for w in WATCHED_15_TARGETS
                ],
                "learned_paths": {k: asdict(v) for k, v in self.learned.items()},
            }
            self.json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        except Exception:
            pass

    def get_valid_learned_steps(self, dot_key: str) -> Optional[List[Dict[str, Any]]]:
        rec = self.learned.get(dot_key)
        if rec is None or not rec.steps:
            return None
        # 若連續失敗超過成功次數 + 2，退回重新探索學習新路徑
        if rec.fail_count > rec.clear_count + 2:
            return None
        return list(rec.steps)

    def record_distilled_trace(
        self,
        dot_key: str,
        label: str,
        raw_trace: List[Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        """將探索過程記錄蒸餾為最短有效路徑：
        1. 剔除所有 `progressed == False` 的無效盲點點擊。
        2. 剔除同一畫面連續重複點擊同一座標格的冗餘步驟。
        3. 若新蒸餾序列更短或尚無紀錄，更新為最佳路徑。
        """
        distilled: List[Dict[str, Any]] = []
        repeat_run = 0
        for step in raw_trace:
            if not step.get("progressed", True):
                continue
            kind = step.get("kind", "")
            if kind not in ("tap_xy", "tap_template", "swipe"):
                continue
            # 剔除中途退回 main_city 後的重複重入迴圈（避免一條最佳路徑重複記錄兩輪進出）
            if distilled and step.get("screen") == "main_city":
                break
            if distilled:
                prev = distilled[-1]
                same_step = (
                    prev.get("screen") == step.get("screen")
                    and prev.get("kind") == kind
                    and prev.get("target_xy") == step.get("target_xy")
                    and prev.get("template_id") == step.get("template_id")
                )
                if same_step:
                    repeat_run += 1
                    # 非領獎重複步驟一律去重；連續領獎同座標最多保留 2 次避免洗版
                    if (not step.get("is_claim", False)) or repeat_run >= 2:
                        continue
                else:
                    repeat_run = 0
            distilled.append(
                {
                    "screen": step.get("screen", ""),
                    "kind": kind,
                    "target_xy": step.get("target_xy"),
                    "template_id": step.get("template_id", ""),
                    "swipe_coords": step.get("swipe_coords"),
                    "is_claim": bool(step.get("is_claim", False)),
                    "reason": step.get("reason", ""),
                }
            )

        if not distilled:
            return []

        now = time.time()
        existing = self.learned.get(dot_key)
        if existing is None:
            self.learned[dot_key] = LearnedDotPath(
                dot_key=dot_key,
                label=label,
                steps=distilled,
                clear_count=1,
                fail_count=0,
                avg_steps=float(len(distilled)),
                updated_at=round(now, 2),
            )
        else:
            existing.clear_count += 1
            existing.fail_count = 0
            existing.updated_at = round(now, 2)
            # 保留步數更精簡的有效消除路徑（去掉多餘試探）
            if len(distilled) <= len(existing.steps) or not existing.steps:
                existing.steps = distilled
            existing.avg_steps = round(0.7 * existing.avg_steps + 0.3 * len(distilled), 2)

        self.save()
        return distilled

    def record_replay_outcome(self, dot_key: str, cleared: bool) -> None:
        rec = self.learned.get(dot_key)
        if rec is None:
            return
        if cleared:
            rec.clear_count += 1
            rec.fail_count = 0
        else:
            rec.fail_count += 1
        rec.updated_at = round(time.time(), 2)
        self.save()


def match_watched_target_by_dot(screen_id: str, dot_center: Tuple[int, int]) -> Optional[WatchedDotSpec]:
    """判斷某顆偵測到的紅點是否對應 15 張指定必檢紅點項目之一。"""
    if screen_id != "main_city":
        return None
    cx, cy = dot_center
    for spec in WATCHED_15_TARGETS:
        if spec.slot_id == "img10_11_12_crystal_lab":
            continue
        rx, ry, rw, rh = spec.dot_roi
        if (rx - 14) <= cx <= (rx + rw + 14) and (ry - 14) <= cy <= (ry + rh + 14):
            return spec
    return None
