"""自我學習畫面流程圖資料庫引擎（screen_graph.db / SQLite）。

對應規格【三、1~3, 5, 7】與【四、2】：
1. screens 表：畫面 ID (screen_id)、名稱 (name)、特徵小圖路徑 (feature_path)、局部 ROI (roi)。
2. actions 表：來源畫面 (from_screen)、點擊座標或模板 (target_spec)、結果畫面 (to_screen)、
   成功次數 (success_count)、失敗次數 (fail_count)、連續失敗次數 (consecutive_failures)、
   過期標記 (expired)、最後使用時間 (last_used_at)。
3. 選取策略：依畫面查詢未過期 (expired=0) 且成功率最高的動作執行。
4. 失效處理：同一筆 action 連續失敗達 3 次自動標記過期 (expired=1)，退回 VLM 重新學習。
5. VLM 自動學習：未知畫面經 VLM 回傳後，自動裁切特徵小圖存入 templates/720x1280/ 並寫入 screens 與 actions，下次直接走 OpenCV 比對。
"""

from __future__ import annotations

import atexit
import heapq
import json
import logging
import os
import re
import sqlite3
import threading
import weakref
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any, Iterator, Optional, Tuple

import numpy as np

from .config_loader import PROJECT_ROOT
from .vision.matcher import RoiTemplateMatcher
from .vision.vlm_client import VlmDecision


def _now_iso() -> str:
    return datetime.now().strftime("%Y-%m-%dT%H:%M:%S")


def _mark_dropbox_ignored(path: Path) -> None:
    """在 Windows NTFS 設定 com.dropbox.ignored 屬性，防止 Dropbox 同步鎖定 SQLite 資料庫檔。"""
    if os.name != "nt" or not path.exists():
        return
    try:
        with open(f"{path}:com.dropbox.ignored", "wb") as f:
            f.write(b"1")
    except OSError:
        pass


@dataclass
class ScreenNode:
    screen_id: str
    name: str
    feature_path: str
    roi: Tuple[int, int, int, int]
    learned_source: str = "template"
    updated_at: str = ""


@dataclass
class GraphAction:
    action_id: int
    from_screen: str
    target_spec: str      # 'tpl:<template_id>' | 'xy:<x>,<y>' | 'swipe:<x1>,<y1>,<x2>,<y2>,<ms>' | 'back'
    to_screen: str
    intent: str
    success_count: int
    fail_count: int
    consecutive_failures: int
    expired: bool
    last_used_at: str
    avg_elapsed_ms: float = 260.0
    noop_count: int = 0

    @property
    def total_runs(self) -> int:
        return self.success_count + self.fail_count

    @property
    def success_rate(self) -> float:
        if self.total_runs <= 0:
            # 剛由 VLM 或探索寫入尚未實測的新動作給予 0.75 初始探索權重
            return 0.75
        return float(self.success_count) / float(self.total_runs)

    @property
    def smoothed_rate(self) -> float:
        """Laplace/Beta 平滑經驗成功率，避免小樣本 1/1 壓過 500/510 穩定路徑。"""
        return float(self.success_count + 1) / float(self.total_runs + 2)

    @property
    def expected_cost_ms(self) -> float:
        """期望真實耗時成本（毫秒）：結合單步平均耗時、重試期望代價與無效點擊懲罰。"""
        base_ms = max(80.0, float(self.avg_elapsed_ms)) + 160.0
        rate = max(0.05, self.smoothed_rate)
        noop_pen = 140.0 * float(min(6, max(0, self.noop_count)))
        return (base_ms / rate) + noop_pen


@dataclass
class TransitionUpdate:
    matched_expected: bool
    just_expired: bool
    action: Optional[GraphAction]


class ScreenGraphDB:
    """執行緒安全的 SQLite 畫面流程圖存取與自我學習管理器。"""

    def __init__(
        self,
        db_path: Optional[Path] = None,
        max_consecutive_failures: int = 3,
        project_root: Optional[Path] = None,
        logger: Optional[logging.Logger] = None,
    ) -> None:
        self.root = project_root or PROJECT_ROOT
        self.db_path = db_path or (self.root / "screen_graph.db")
        self.max_consecutive_failures = int(max_consecutive_failures)
        self.log = logger or logging.getLogger("wos_bot.screen_graph")
        self._lock = threading.RLock()
        self._conn: Optional[sqlite3.Connection] = None
        self._init_schema()
        ref = weakref.ref(self)
        atexit.register(lambda r=ref: r().close() if r() is not None else None)

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), timeout=10.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        # v6.33 Benchmark Z1：SQLite WAL + synchronous=NORMAL 實測 Windows NTFS 提交由 2.338ms 降至 0.097ms（提速 24.1x、0 誤差）
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        conn.execute("PRAGMA wal_autocheckpoint=200;")
        conn.execute("PRAGMA temp_store=MEMORY;")
        conn.execute("PRAGMA foreign_keys=OFF;")
        for suf in ("-wal", "-shm"):
            _mark_dropbox_ignored(Path(f"{self.db_path}{suf}"))
        return conn

    def close(self) -> None:
        """關閉長駐 SQLite 連線並先收口 WAL 檢查點，釋放 Windows 檔案控制代碼。"""
        with self._lock:
            if self._conn is not None:
                try:
                    self._conn.execute("PRAGMA wal_checkpoint(TRUNCATE);")
                except Exception:
                    pass
                try:
                    self._conn.close()
                except Exception:
                    pass
                self._conn = None

    @contextmanager
    def _session(self) -> Iterator[sqlite3.Connection]:
        """以執行緒安全的長駐連線執行交易，免除每步開關檔案與 fsync 延遲。"""
        with self._lock:
            if self._conn is None:
                self._conn = self._connect()
            try:
                with self._conn:
                    yield self._conn
            except sqlite3.DatabaseError:
                self.close()
                raise

    def _init_schema(self) -> None:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        with self._session() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS screens (
                    screen_id       TEXT PRIMARY KEY,
                    name            TEXT NOT NULL,
                    feature_path    TEXT NOT NULL,
                    roi             TEXT NOT NULL,
                    learned_source  TEXT NOT NULL DEFAULT 'template',
                    updated_at      TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS actions (
                    action_id             INTEGER PRIMARY KEY AUTOINCREMENT,
                    from_screen           TEXT NOT NULL,
                    target_spec           TEXT NOT NULL,
                    to_screen             TEXT NOT NULL,
                    intent                TEXT NOT NULL DEFAULT '',
                    success_count         INTEGER NOT NULL DEFAULT 0,
                    fail_count            INTEGER NOT NULL DEFAULT 0,
                    consecutive_failures  INTEGER NOT NULL DEFAULT 0,
                    expired               INTEGER NOT NULL DEFAULT 0,
                    last_used_at          TEXT NOT NULL,
                    avg_elapsed_ms        REAL NOT NULL DEFAULT 260.0,
                    noop_count            INTEGER NOT NULL DEFAULT 0,
                    UNIQUE(from_screen, target_spec, to_screen)
                );

                CREATE INDEX IF NOT EXISTS idx_actions_from
                    ON actions(from_screen, expired);
                """
            )
            cols = {str(r["name"]) for r in conn.execute("PRAGMA table_info(actions)").fetchall()}
            if "avg_elapsed_ms" not in cols:
                conn.execute("ALTER TABLE actions ADD COLUMN avg_elapsed_ms REAL NOT NULL DEFAULT 260.0")
            if "noop_count" not in cols:
                conn.execute("ALTER TABLE actions ADD COLUMN noop_count INTEGER NOT NULL DEFAULT 0")
        _mark_dropbox_ignored(self.db_path)

    # -------------------- 1. 畫面節點註冊與同步 --------------------

    def upsert_screen(
        self,
        screen_id: str,
        name: str,
        feature_path: str,
        roi: Tuple[int, int, int, int],
        learned_source: str = "template",
    ) -> None:
        roi_json = json.dumps([int(v) for v in roi])
        now = _now_iso()
        with self._session() as conn:
            conn.execute(
                """
                INSERT INTO screens (screen_id, name, feature_path, roi, learned_source, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(screen_id) DO UPDATE SET
                    name = excluded.name,
                    feature_path = excluded.feature_path,
                    roi = excluded.roi,
                    updated_at = excluded.updated_at
                """,
                (screen_id, name, feature_path, roi_json, learned_source, now),
            )

    def bootstrap_from_templates_yaml(self, matcher: RoiTemplateMatcher) -> int:
        """將 templates.yaml 內已定義的所有畫面與主錨點同步登記至 screens 表。"""
        count = 0
        for scr in matcher.screens:
            if not scr.anchors:
                continue
            primary_anc = matcher.templates.get(scr.anchors[0])
            if primary_anc is None:
                continue
            try:
                rel_path = primary_anc.path.relative_to(self.root).as_posix()
            except ValueError:
                rel_path = primary_anc.path.as_posix()
            self.upsert_screen(
                screen_id=scr.screen_id,
                name=scr.description or scr.screen_id,
                feature_path=rel_path,
                roi=primary_anc.roi,
                learned_source="vlm" if scr.screen_id.startswith("vlm_") else "template",
            )
            count += 1
        return count

    # -------------------- 2. 最高成功率動作選取與路徑搜尋 --------------------

    @staticmethod
    def _row_to_action(row: sqlite3.Row) -> GraphAction:
        keys = row.keys()
        return GraphAction(
            action_id=int(row["action_id"]),
            from_screen=str(row["from_screen"]),
            target_spec=str(row["target_spec"]),
            to_screen=str(row["to_screen"]),
            intent=str(row["intent"]),
            success_count=int(row["success_count"]),
            fail_count=int(row["fail_count"]),
            consecutive_failures=int(row["consecutive_failures"]),
            expired=bool(row["expired"]),
            last_used_at=str(row["last_used_at"]),
            avg_elapsed_ms=float(row["avg_elapsed_ms"]) if "avg_elapsed_ms" in keys else 260.0,
            noop_count=int(row["noop_count"]) if "noop_count" in keys else 0,
        )

    def list_screens(self) -> list[ScreenNode]:
        with self._session() as conn:
            rows = conn.execute("SELECT * FROM screens ORDER BY screen_id ASC").fetchall()
        out: list[ScreenNode] = []
        for r in rows:
            raw_roi = json.loads(r["roi"])
            out.append(
                ScreenNode(
                    screen_id=str(r["screen_id"]),
                    name=str(r["name"]),
                    feature_path=str(r["feature_path"]),
                    roi=(int(raw_roi[0]), int(raw_roi[1]), int(raw_roi[2]), int(raw_roi[3])),
                    learned_source=str(r["learned_source"]),
                    updated_at=str(r["updated_at"]),
                )
            )
        return out

    def list_actions(self, include_expired: bool = True) -> list[GraphAction]:
        sql = "SELECT * FROM actions"
        if not include_expired:
            sql += " WHERE expired = 0"
        sql += " ORDER BY from_screen ASC, success_count DESC, action_id ASC"
        with self._session() as conn:
            rows = conn.execute(sql).fetchall()
        return [self._row_to_action(r) for r in rows]

    def get_actions_from(self, from_screen: str, include_expired: bool = False) -> list[GraphAction]:
        sql = "SELECT * FROM actions WHERE from_screen = ?"
        if not include_expired:
            sql += " AND expired = 0"
        with self._session() as conn:
            rows = conn.execute(sql, (from_screen,)).fetchall()
        actions = [self._row_to_action(r) for r in rows]
        actions.sort(key=lambda a: (a.success_rate, a.success_count), reverse=True)
        return actions

    def has_only_expired_actions(self, from_screen: str) -> bool:
        """判斷某畫面是否曾學過動作但已全部因連續失敗 3 次而過期（供觸發 VLM 重新學習）。"""
        all_acts = self.get_actions_from(from_screen, include_expired=True)
        if not all_acts:
            return False
        return all(a.expired for a in all_acts)

    def select_best_action(
        self,
        from_screen: str,
        to_screen: Optional[str] = None,
        intent: Optional[str] = None,
    ) -> Optional[GraphAction]:
        """從 actions 表選出目前畫面未過期且成功率最高的動作。"""
        candidates = self.get_actions_from(from_screen, include_expired=False)
        if to_screen:
            candidates = [a for a in candidates if a.to_screen == to_screen]
        if intent:
            intent_filtered = [a for a in candidates if a.intent == intent]
            if intent_filtered:
                candidates = intent_filtered
        if not candidates:
            return None
        # 以期望真實耗時成本越低越優先（兼顧高成功率、低延遲與零無效點擊）
        candidates.sort(key=lambda a: (a.expected_cost_ms, -a.success_count))
        return candidates[0]

    # 不可作為跨頁導航中繼站的暫態彈窗畫面（避免歷史雙程序併發雜訊把領獎彈窗當成導航跳板）
    _TRANSIENT_POPUP_SCREENS = frozenset(
        {
            "unknown",
            "",
            "paused",
            "modal_claim_popup",
            "congrats_dismiss_popup",
            "exit_confirm_dialog",
            "network_reconnect_dialog",
            "promo_carnival_popup",
            "player_city_popup",
            "diamond_donate_confirm_popup",
        }
    )

    def find_best_route(self, start_screen: str, goal_screen: str) -> list[GraphAction]:
        """在未過期的畫面流程圖中，以期望真實耗時（Expected-Time Dijkstra）搜尋從 start_screen 到 goal_screen 最快最穩的最佳點擊路徑。"""
        if start_screen == goal_screen:
            return []
        actions = self.list_actions(include_expired=False)
        adj: dict[str, list[GraphAction]] = {}
        for a in actions:
            if a.from_screen == a.to_screen or a.to_screen in ("unknown", ""):
                continue
            # 中繼節點不可為暫態系統彈窗（除非目標本身就是該畫面）
            if a.to_screen != goal_screen and a.to_screen in self._TRANSIENT_POPUP_SCREENS:
                continue
            if a.from_screen != start_screen and a.from_screen in self._TRANSIENT_POPUP_SCREENS:
                continue
            # 純座標點擊 (xy:) 需累積至少 3 次實戰成功驗證才納入跨頁自動導航，徹底過濾偶發單次雜訊；具名模板 (tpl:) 優先給予穩定加權
            if a.target_spec.startswith("xy:") and a.success_count < 3:
                continue
            adj.setdefault(a.from_screen, []).append(a)

        pq: list[Tuple[float, str, list[GraphAction]]] = [(0.0, start_screen, [])]
        best_cost: dict[str, float] = {start_screen: 0.0}

        while pq:
            cost, cur, path = heapq.heappop(pq)
            if cur == goal_screen:
                return path
            if cost > best_cost.get(cur, float("inf")):
                continue
            for edge in adj.get(cur, []):
                # 具名 ROI 模板比對 (tpl:) 具備視覺錨點校驗保護，較純固定座標更抗位移
                edge_cost = edge.expected_cost_ms * (0.78 if edge.target_spec.startswith("tpl:") else 1.0)
                nxt_cost = cost + edge_cost
                if nxt_cost < best_cost.get(edge.to_screen, float("inf")) and len(path) < 8:
                    best_cost[edge.to_screen] = nxt_cost
                    heapq.heappush(pq, (nxt_cost, edge.to_screen, path + [edge]))
        return []

    # -------------------- 3. 轉換結果驗證、計數更新與 3 次失效過期 --------------------

    def register_candidate_action(
        self,
        from_screen: str,
        target_spec: str,
        to_screen: str = "any_change",
        intent: str = "",
    ) -> GraphAction:
        """預先登記一筆新學到的動作（例如由 VLM 建議的動作），若原本已過期則重置為有效。"""
        now = _now_iso()
        with self._session() as conn:
            conn.execute(
                """
                INSERT INTO actions (
                    from_screen, target_spec, to_screen, intent,
                    success_count, fail_count, consecutive_failures, expired, last_used_at
                )
                VALUES (?, ?, ?, ?, 0, 0, 0, 0, ?)
                ON CONFLICT(from_screen, target_spec, to_screen) DO UPDATE SET
                    intent = CASE WHEN excluded.intent != '' THEN excluded.intent ELSE actions.intent END,
                    consecutive_failures = 0,
                    expired = 0,
                    last_used_at = excluded.last_used_at
                """,
                (from_screen, target_spec, to_screen, intent, now),
            )
            row = conn.execute(
                "SELECT * FROM actions WHERE from_screen = ? AND target_spec = ? AND to_screen = ?",
                (from_screen, target_spec, to_screen),
            ).fetchone()
        assert row is not None
        return self._row_to_action(row)

    def record_transition(
        self,
        from_screen: str,
        target_spec: str,
        actual_after_screen: str,
        step_succeeded: bool,
        expected_to_screen: str = "",
        intent: str = "",
        elapsed_ms: float = 260.0,
        was_noop: bool = False,
    ) -> TransitionUpdate:
        """記錄單步操作後的實際畫面轉換，自動更新平均耗時、無效點擊計數、成功／失敗次數與連敗 3 次過期淘汰。"""
        if not from_screen or from_screen in ("unknown", "paused"):
            return TransitionUpdate(matched_expected=False, just_expired=False, action=None)

        # 修正：在信件／任務等疊層按 back 時，若原本是從野外開啟則會合法退回 world_map（並非失敗！）
        if (
            not step_succeeded
            and target_spec == "back"
            and actual_after_screen in ("main_city", "world_map", "alliance_menu")
            and actual_after_screen != from_screen
        ):
            step_succeeded = True
            expected_to_screen = actual_after_screen

        now = _now_iso()
        target_to = expected_to_screen or actual_after_screen or "unknown"
        clamped_ms = max(40.0, min(5000.0, float(elapsed_ms)))
        noop_inc = 1 if was_noop else 0

        with self._session() as conn:
            # 優先查對應 expected_to_screen 的既有記錄；若無則查 VLM 預先登記的 'any_change' 候選記錄
            existing = None
            if expected_to_screen:
                existing = conn.execute(
                    "SELECT * FROM actions WHERE from_screen = ? AND target_spec = ? AND to_screen = ?",
                    (from_screen, target_spec, expected_to_screen),
                ).fetchone()
                if existing is None:
                    existing = conn.execute(
                        "SELECT * FROM actions WHERE from_screen = ? AND target_spec = ? AND to_screen = 'any_change'",
                        (from_screen, target_spec),
                    ).fetchone()
            else:
                existing = conn.execute(
                    """
                    SELECT * FROM actions
                    WHERE from_screen = ? AND target_spec = ?
                    ORDER BY expired ASC, success_count DESC, action_id DESC
                    LIMIT 1
                    """,
                    (from_screen, target_spec),
                ).fetchone()

            if step_succeeded:
                # 若先前是由 VLM 建立的 'any_change' 預備邊，第一次實測成功且認出具體目標畫面時升級為真實 to_screen
                if existing is not None and str(existing["to_screen"]) == "any_change" and actual_after_screen not in ("", "unknown"):
                    conn.execute("DELETE FROM actions WHERE action_id = ?", (int(existing["action_id"]),))
                    existing = None
                    target_to = actual_after_screen
                elif existing is not None:
                    target_to = str(existing["to_screen"])

                conn.execute(
                    """
                    INSERT INTO actions (
                        from_screen, target_spec, to_screen, intent,
                        success_count, fail_count, consecutive_failures, expired, last_used_at,
                        avg_elapsed_ms, noop_count
                    )
                    VALUES (?, ?, ?, ?, 1, 0, 0, 0, ?, ?, 0)
                    ON CONFLICT(from_screen, target_spec, to_screen) DO UPDATE SET
                        success_count = actions.success_count + 1,
                        consecutive_failures = 0,
                        expired = 0,
                        noop_count = CASE WHEN actions.noop_count > 0 THEN actions.noop_count - 1 ELSE 0 END,
                        avg_elapsed_ms = ROUND(actions.avg_elapsed_ms * 0.8 + excluded.avg_elapsed_ms * 0.2, 1),
                        intent = CASE WHEN excluded.intent != '' THEN excluded.intent ELSE actions.intent END,
                        last_used_at = excluded.last_used_at
                    """,
                    (from_screen, target_spec, target_to, intent, now, clamped_ms),
                )
                updated_row = conn.execute(
                    "SELECT * FROM actions WHERE from_screen = ? AND target_spec = ? AND to_screen = ?",
                    (from_screen, target_spec, target_to),
                ).fetchone()
                act = self._row_to_action(updated_row) if updated_row else None
                return TransitionUpdate(matched_expected=True, just_expired=False, action=act)

            # 操作失敗或未抵達預期畫面：累加 fail_count、noop_count 與 consecutive_failures
            if existing is not None:
                aid = int(existing["action_id"])
                was_expired = bool(existing["expired"])
                new_consec = int(existing["consecutive_failures"]) + 1
                new_expired = 1 if new_consec >= self.max_consecutive_failures else int(existing["expired"])
                conn.execute(
                    """
                    UPDATE actions
                    SET fail_count = fail_count + 1,
                        consecutive_failures = ?,
                        expired = ?,
                        noop_count = noop_count + ?,
                        last_used_at = ?
                    WHERE action_id = ?
                    """,
                    (new_consec, new_expired, noop_inc, now, aid),
                )
                updated_row = conn.execute("SELECT * FROM actions WHERE action_id = ?", (aid,)).fetchone()
                act = self._row_to_action(updated_row) if updated_row else None
                just_exp = (not was_expired) and bool(new_expired)
                if just_exp:
                    self.log.warning(
                        "動作已連續失敗 %d 次，自動標記過期 (expired=1) 並退回 VLM 重新學習：%s --[%s]--> %s",
                        new_consec,
                        from_screen,
                        target_spec,
                        existing["to_screen"],
                    )
                return TransitionUpdate(matched_expected=False, just_expired=just_exp, action=act)

            # 全新失敗記錄
            new_exp = 1 if self.max_consecutive_failures <= 1 else 0
            conn.execute(
                """
                INSERT INTO actions (
                    from_screen, target_spec, to_screen, intent,
                    success_count, fail_count, consecutive_failures, expired, last_used_at,
                    avg_elapsed_ms, noop_count
                )
                VALUES (?, ?, ?, ?, 0, 1, 1, ?, ?, ?, ?)
                ON CONFLICT(from_screen, target_spec, to_screen) DO UPDATE SET
                    fail_count = actions.fail_count + 1,
                    consecutive_failures = actions.consecutive_failures + 1,
                    noop_count = actions.noop_count + excluded.noop_count,
                    expired = CASE WHEN actions.consecutive_failures + 1 >= ? THEN 1 ELSE actions.expired END,
                    last_used_at = excluded.last_used_at
                """,
                (from_screen, target_spec, target_to, intent, new_exp, now, clamped_ms, noop_inc, self.max_consecutive_failures),
            )
            updated_row = conn.execute(
                "SELECT * FROM actions WHERE from_screen = ? AND target_spec = ? AND to_screen = ?",
                (from_screen, target_spec, target_to),
            ).fetchone()
            act = self._row_to_action(updated_row) if updated_row else None
            return TransitionUpdate(
                matched_expected=False,
                just_expired=bool(act and act.expired),
                action=act,
            )

    # -------------------- 4. VLM 判斷結果自動轉存特徵小圖與流程圖 --------------------

    def learn_from_vlm(
        self,
        frame_bgr: np.ndarray,
        vlm_decision: VlmDecision,
        matcher: RoiTemplateMatcher,
    ) -> Tuple[str, GraphAction]:
        """將 VLM 回傳之未知畫面名稱、特徵區塊與建議動作自動存成 PNG 模板、templates.yaml 與 screen_graph.db。

        下次再遇到同一畫面時，Tier 1 OpenCV 比對即可直接認出並從 actions 表取出動作執行！
        """
        from template_tool import save_cropped_template

        raw_scr = re.sub(r"[^a-zA-Z0-9_]+", "_", vlm_decision.screen.strip().lower()).strip("_")
        if not raw_scr or raw_scr == "unknown":
            raw_scr = f"learned_{datetime.now().strftime('%H%M%S')}"
        screen_id = raw_scr if raw_scr.startswith("vlm_") else f"vlm_{raw_scr}"

        fh, fw = frame_bgr.shape[:2]
        if vlm_decision.anchor_roi is not None:
            ax, ay, aw, ah = vlm_decision.anchor_roi
            ax = max(0, min(fw - 16, int(ax)))
            ay = max(0, min(fh - 16, int(ay)))
            aw = max(16, min(fw - ax, int(aw)))
            ah = max(16, min(fh - ay, int(ah)))
            crop_box = (ax, ay, aw, ah)
        else:
            # 預設擷取頂部標題或彈窗標題特徵帶作為錨點
            crop_box = (200, 12, 320, 56)

        tpl_name = f"anchor_{screen_id}"
        out_png, expanded_roi = save_cropped_template(
            frame_bgr=frame_bgr,
            name=tpl_name,
            crop_box=crop_box,
            margin=24,
            threshold=0.85,
            screen=screen_id,
            is_anchor=True,
            screen_desc=f"VLM 自動學習畫面：{vlm_decision.reason or screen_id}",
            screen_priority=18,
            min_anchors=1,
            description=f"VLM 特徵錨點 ({screen_id})",
            yaml_path=matcher.yaml_path,
            project_root=self.root,
        )
        matcher.reload()

        rel_png = out_png.relative_to(self.root).as_posix()
        self.upsert_screen(
            screen_id=screen_id,
            name=vlm_decision.reason or screen_id,
            feature_path=rel_png,
            roi=expanded_roi,
            learned_source="vlm",
        )

        if vlm_decision.action == "tap":
            target_spec = f"xy:{int(vlm_decision.x)},{int(vlm_decision.y)}"
        else:
            target_spec = "back"

        learned_act = self.register_candidate_action(
            from_screen=screen_id,
            target_spec=target_spec,
            to_screen="any_change",
            intent="vlm_auto",
        )
        self.log.info(
            "已完成 VLM 自我學習：新增畫面 %s (錨點=%s, ROI=%s) 與動作 %s",
            screen_id,
            rel_png,
            list(expanded_roi),
            target_spec,
        )
        return screen_id, learned_act
