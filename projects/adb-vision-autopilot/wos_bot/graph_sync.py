"""自我學習畫面流程圖 JSON 匯出／匯入與多電腦無損合併引擎（CRDT G-Counter）。

對應規格【四、2】：
1. screen_graph.db 不進 Git 版控。
2. 提供 export_graph.py / import_graph.py，將流程圖轉成「一個畫面一個 JSON 檔」（screen_graph/<screen_id>.json），方便跨電腦 Git 合併。
3. 啟動時自動匯入（import_graph_from_dir）、結束時自動匯出（export_graph_to_dir）。
4. 兩台電腦的記錄合併時，透過依主機名稱分帳之計數器（by_host / action_host_stats），將不同電腦的成功／失敗次數相加，絕不互相覆蓋，同時確保同一台電腦重開時冪等不重複累加。
"""

from __future__ import annotations

import json
import logging
import re
import socket
from pathlib import Path
from typing import Any, Optional

from .config_loader import PROJECT_ROOT
from .screen_graph import ScreenGraphDB, _now_iso


def get_local_host_id() -> str:
    """取得標準化本機識別名稱（例如 'workstation_b'），供多電腦合併分帳使用。"""
    raw = socket.gethostname().strip() or "local_pc"
    cleaned = re.sub(r"[^a-zA-Z0-9_\-\u4e00-\u9fff]+", "_", raw).strip("_")
    return cleaned or "local_pc"


def _safe_screen_filename(screen_id: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_\-]+", "_", screen_id.strip()).strip("_")
    return f"{cleaned or 'unknown'}.json"


def _ensure_host_ledger_table(graph_db: ScreenGraphDB) -> None:
    with graph_db._session() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS action_host_stats (
                from_screen   TEXT NOT NULL,
                target_spec   TEXT NOT NULL,
                to_screen     TEXT NOT NULL,
                host_id       TEXT NOT NULL,
                success_count INTEGER NOT NULL DEFAULT 0,
                fail_count    INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (from_screen, target_spec, to_screen, host_id)
            );
            """
        )


def _sync_local_host_delta_in_db(graph_db: ScreenGraphDB, local_host: str) -> None:
    """將 actions 表中由本機新增的執行次數同步回 action_host_stats[local_host]。"""
    _ensure_host_ledger_table(graph_db)
    with graph_db._session() as conn:
        actions = conn.execute("SELECT * FROM actions").fetchall()
        for act in actions:
            fs = str(act["from_screen"])
            ts = str(act["target_spec"])
            tos = str(act["to_screen"])
            tot_s = int(act["success_count"])
            tot_f = int(act["fail_count"])

            ledger_rows = conn.execute(
                """
                SELECT host_id, success_count, fail_count
                FROM action_host_stats
                WHERE from_screen = ? AND target_spec = ? AND to_screen = ?
                """,
                (fs, ts, tos),
            ).fetchall()

            other_s = sum(int(r["success_count"]) for r in ledger_rows if str(r["host_id"]) != local_host)
            other_f = sum(int(r["fail_count"]) for r in ledger_rows if str(r["host_id"]) != local_host)
            prev_local_s = next(
                (int(r["success_count"]) for r in ledger_rows if str(r["host_id"]) == local_host),
                0,
            )
            prev_local_f = next(
                (int(r["fail_count"]) for r in ledger_rows if str(r["host_id"]) == local_host),
                0,
            )

            local_s = max(prev_local_s, max(0, tot_s - other_s))
            local_f = max(prev_local_f, max(0, tot_f - other_f))

            if local_s > 0 or local_f > 0 or not ledger_rows:
                conn.execute(
                    """
                    INSERT INTO action_host_stats (
                        from_screen, target_spec, to_screen, host_id, success_count, fail_count
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                    ON CONFLICT(from_screen, target_spec, to_screen, host_id) DO UPDATE SET
                        success_count = excluded.success_count,
                        fail_count = excluded.fail_count
                    """,
                    (fs, ts, tos, local_host, local_s, local_f),
                )


def export_graph_to_dir(
    graph_db: ScreenGraphDB,
    out_dir: Optional[Path] = None,
    host_id: Optional[str] = None,
    logger: Optional[logging.Logger] = None,
) -> dict[str, Any]:
    """將 screen_graph.db 匯出為「一個畫面一個 JSON 檔」（screen_graph/<screen_id>.json）。

    若輸出資料夾已有其他電腦匯出的 JSON，會自動保留並加總其他電腦的 by_host 計數，絕不覆蓋。
    """
    log = logger or logging.getLogger("wos_bot.graph_sync")
    target_dir = out_dir or (PROJECT_ROOT / "screen_graph")
    target_dir.mkdir(parents=True, exist_ok=True)
    local_host = (host_id or get_local_host_id()).strip()

    _sync_local_host_delta_in_db(graph_db, local_host)

    screens_map = {s.screen_id: s for s in graph_db.list_screens()}
    all_actions = graph_db.list_actions(include_expired=True)
    actions_by_screen: dict[str, list[Any]] = {}
    for act in all_actions:
        actions_by_screen.setdefault(act.from_screen, []).append(act)

    # 讀取資料庫內各主機分帳記錄
    ledger_map: dict[tuple[str, str, str], dict[str, dict[str, int]]] = {}
    with graph_db._session() as conn:
        for r in conn.execute("SELECT * FROM action_host_stats").fetchall():
            key = (str(r["from_screen"]), str(r["target_spec"]), str(r["to_screen"]))
            ledger_map.setdefault(key, {})[str(r["host_id"])] = {
                "success_count": int(r["success_count"]),
                "fail_count": int(r["fail_count"]),
            }

    all_screen_ids = sorted(set(screens_map.keys()) | set(actions_by_screen.keys()))
    exported_files = 0
    exported_actions = 0

    for sid in all_screen_ids:
        if not sid or sid in ("unknown", "paused"):
            continue
        json_path = target_dir / _safe_screen_filename(sid)

        # 若磁碟上已有既有 JSON（例如剛從 Git 拉下另一台電腦的變更），先讀取以保留遠端分帳
        disk_actions_map: dict[tuple[str, str], dict[str, Any]] = {}
        disk_meta: dict[str, Any] = {}
        if json_path.exists():
            try:
                disk_meta = json.loads(json_path.read_text(encoding="utf-8")) or {}
                for da in disk_meta.get("actions") or []:
                    dkey = (str(da.get("target_spec", "")), str(da.get("to_screen", "")))
                    if dkey[0]:
                        disk_actions_map[dkey] = da
            except Exception as exc:
                log.warning("讀取既有流程圖 JSON 失敗 (%s)：%s", json_path.name, exc)

        scr = screens_map.get(sid)
        doc: dict[str, Any] = {
            "schema_version": 1,
            "screen_id": sid,
            "name": scr.name if scr else str(disk_meta.get("name", sid)),
            "feature_path": scr.feature_path if scr else str(disk_meta.get("feature_path", "")),
            "roi": list(scr.roi) if scr else list(disk_meta.get("roi", [0, 0, 720, 1280])),
            "learned_source": scr.learned_source if scr else str(disk_meta.get("learned_source", "template")),
            "actions": [],
        }

        db_acts = {
            (a.target_spec, a.to_screen): a
            for a in actions_by_screen.get(sid, [])
        }
        all_edge_keys = sorted(set(db_acts.keys()) | set(disk_actions_map.keys()))

        for t_spec, to_scr in all_edge_keys:
            db_a = db_acts.get((t_spec, to_scr))
            disk_a = disk_actions_map.get((t_spec, to_scr), {})

            merged_hosts: dict[str, dict[str, int]] = {}
            # 1) 先合併磁碟既有 by_host
            raw_disk_hosts = disk_a.get("by_host")
            if isinstance(raw_disk_hosts, dict) and raw_disk_hosts:
                for h_name, h_stat in raw_disk_hosts.items():
                    if isinstance(h_stat, dict):
                        merged_hosts[str(h_name)] = {
                            "success_count": int(h_stat.get("success_count", 0)),
                            "fail_count": int(h_stat.get("fail_count", 0)),
                        }
            elif disk_a and db_a is None:
                # 磁碟上有舊格式無 by_host 的遠端記錄
                merged_hosts["external_import"] = {
                    "success_count": int(disk_a.get("success_count", 0)),
                    "fail_count": int(disk_a.get("fail_count", 0)),
                }

            # 2) 再合併資料庫 ledger_map
            for h_name, h_stat in ledger_map.get((sid, t_spec, to_scr), {}).items():
                prev = merged_hosts.get(h_name, {"success_count": 0, "fail_count": 0})
                merged_hosts[h_name] = {
                    "success_count": max(prev["success_count"], int(h_stat["success_count"])),
                    "fail_count": max(prev["fail_count"], int(h_stat["fail_count"])),
                }

            if not merged_hosts and db_a is not None:
                merged_hosts[local_host] = {
                    "success_count": int(db_a.success_count),
                    "fail_count": int(db_a.fail_count),
                }

            # 清理 0/0 空分帳（僅保留有計數或唯一主機記錄）
            non_zero_hosts = {
                k: v for k, v in sorted(merged_hosts.items())
                if v["success_count"] > 0 or v["fail_count"] > 0
            }
            if not non_zero_hosts:
                non_zero_hosts = {local_host: {"success_count": 0, "fail_count": 0}}

            total_succ = sum(v["success_count"] for v in non_zero_hosts.values())
            total_fail = sum(v["fail_count"] for v in non_zero_hosts.values())

            intent_val = (db_a.intent if db_a and db_a.intent else str(disk_a.get("intent", "")))
            consec_val = int(db_a.consecutive_failures) if db_a else int(disk_a.get("consecutive_failures", 0))
            expired_val = bool(db_a.expired) if db_a else bool(disk_a.get("expired", False))
            last_used_val = max(
                str(db_a.last_used_at) if db_a else "",
                str(disk_a.get("last_used_at", "")),
            ) or _now_iso()

            doc["actions"].append(
                {
                    "target_spec": t_spec,
                    "to_screen": to_scr,
                    "intent": intent_val,
                    "success_count": total_succ,
                    "fail_count": total_fail,
                    "consecutive_failures": consec_val,
                    "expired": expired_val,
                    "last_used_at": last_used_val,
                    "by_host": non_zero_hosts,
                }
            )
            exported_actions += 1

        json_path.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        exported_files += 1

    log.info(
        "已將畫面流程圖匯出至 %s（共 %d 個畫面 JSON 檔、%d 條動作記錄，本機=%s）",
        target_dir,
        exported_files,
        exported_actions,
        local_host,
    )
    return {
        "out_dir": str(target_dir),
        "host_id": local_host,
        "screens_exported": exported_files,
        "actions_exported": exported_actions,
    }


def import_graph_from_dir(
    graph_db: ScreenGraphDB,
    in_dir: Optional[Path] = None,
    local_host: Optional[str] = None,
    source_host: Optional[str] = None,
    additive: bool = False,
    logger: Optional[logging.Logger] = None,
) -> dict[str, Any]:
    """從 screen_graph/*.json 匯入並無損合併至 screen_graph.db。

    合併規則（對應【四、2】）：
    - 不同電腦（不同 host_id）的成功次數與失敗次數一律「相加」不覆蓋。
    - 同一台電腦啟動時自動匯入自身先前匯出的 JSON 時，取 max 保持冪等（不會每次重開翻倍）。
    - 若傳入 additive=True（或匯入無 by_host 欄位之外部 JSON），則直接將成功／失敗次數累加至指定來源主機。
    """
    log = logger or logging.getLogger("wos_bot.graph_sync")
    src_dir = in_dir or (PROJECT_ROOT / "screen_graph")
    if not src_dir.exists():
        return {"in_dir": str(src_dir), "screens_imported": 0, "actions_merged": 0}

    my_host = (local_host or get_local_host_id()).strip()
    _sync_local_host_delta_in_db(graph_db, my_host)

    json_files = sorted(src_dir.glob("*.json"))
    screens_imported = 0
    actions_merged = 0

    for jf in json_files:
        try:
            doc = json.loads(jf.read_text(encoding="utf-8")) or {}
        except Exception as exc:
            log.warning("跳過損毀的流程圖 JSON (%s)：%s", jf.name, exc)
            continue

        sid = str(doc.get("screen_id", "")).strip()
        if not sid:
            continue

        raw_roi = doc.get("roi") or [0, 0, 720, 1280]
        roi_tuple = (
            int(raw_roi[0]),
            int(raw_roi[1]),
            int(raw_roi[2]),
            int(raw_roi[3]),
        )
        graph_db.upsert_screen(
            screen_id=sid,
            name=str(doc.get("name", sid)),
            feature_path=str(doc.get("feature_path", "")),
            roi=roi_tuple,
            learned_source=str(doc.get("learned_source", "template")),
        )
        screens_imported += 1

        with graph_db._session() as conn:
            for item in doc.get("actions") or []:
                t_spec = str(item.get("target_spec", "")).strip()
                to_scr = str(item.get("to_screen", "")).strip()
                if not t_spec or not to_scr:
                    continue

                intent = str(item.get("intent", ""))
                inc_consec = int(item.get("consecutive_failures", 0))
                inc_expired = 1 if bool(item.get("expired", False)) else 0
                inc_last_used = str(item.get("last_used_at", "")) or _now_iso()

                raw_by_host = item.get("by_host")
                incoming_hosts: dict[str, tuple[int, int]] = {}
                if source_host:
                    # 明確指定外部來源主機名稱時，將該筆計數歸入 source_host
                    incoming_hosts[source_host] = (
                        int(item.get("success_count", 0)),
                        int(item.get("fail_count", 0)),
                    )
                elif isinstance(raw_by_host, dict) and raw_by_host:
                    for h_name, h_stat in raw_by_host.items():
                        if isinstance(h_stat, dict):
                            incoming_hosts[str(h_name)] = (
                                int(h_stat.get("success_count", 0)),
                                int(h_stat.get("fail_count", 0)),
                            )
                else:
                    ext_key = f"external_{jf.stem}"
                    incoming_hosts[ext_key] = (
                        int(item.get("success_count", 0)),
                        int(item.get("fail_count", 0)),
                    )

                for h_id, (inc_s, inc_f) in incoming_hosts.items():
                    cur_row = conn.execute(
                        """
                        SELECT success_count, fail_count
                        FROM action_host_stats
                        WHERE from_screen = ? AND target_spec = ? AND to_screen = ? AND host_id = ?
                        """,
                        (sid, t_spec, to_scr, h_id),
                    ).fetchone()
                    if cur_row is None:
                        new_h_s, new_h_f = inc_s, inc_f
                    elif additive:
                        new_h_s = int(cur_row["success_count"]) + inc_s
                        new_h_f = int(cur_row["fail_count"]) + inc_f
                    else:
                        new_h_s = max(int(cur_row["success_count"]), inc_s)
                        new_h_f = max(int(cur_row["fail_count"]), inc_f)

                    conn.execute(
                        """
                        INSERT INTO action_host_stats (
                            from_screen, target_spec, to_screen, host_id, success_count, fail_count
                        )
                        VALUES (?, ?, ?, ?, ?, ?)
                        ON CONFLICT(from_screen, target_spec, to_screen, host_id) DO UPDATE SET
                            success_count = excluded.success_count,
                            fail_count = excluded.fail_count
                        """,
                        (sid, t_spec, to_scr, h_id, new_h_s, new_h_f),
                    )

                # 將所有電腦的成功／失敗次數相加，寫回 actions 主表
                totals = conn.execute(
                    """
                    SELECT COALESCE(SUM(success_count), 0) AS total_s,
                           COALESCE(SUM(fail_count), 0) AS total_f
                    FROM action_host_stats
                    WHERE from_screen = ? AND target_spec = ? AND to_screen = ?
                    """,
                    (sid, t_spec, to_scr),
                ).fetchone()
                sum_s = int(totals["total_s"]) if totals else 0
                sum_f = int(totals["total_f"]) if totals else 0

                existing_act = conn.execute(
                    "SELECT * FROM actions WHERE from_screen = ? AND target_spec = ? AND to_screen = ?",
                    (sid, t_spec, to_scr),
                ).fetchone()

                if existing_act is None:
                    conn.execute(
                        """
                        INSERT INTO actions (
                            from_screen, target_spec, to_screen, intent,
                            success_count, fail_count, consecutive_failures, expired, last_used_at
                        )
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (sid, t_spec, to_scr, intent, sum_s, sum_f, inc_consec, inc_expired, inc_last_used),
                    )
                else:
                    prev_s = int(existing_act["success_count"])
                    # 若合併後成功次數增加（代表另一台電腦有成功紀錄），自動解除過期狀態
                    merged_expired = 0 if sum_s > prev_s else (int(existing_act["expired"]) and inc_expired)
                    merged_consec = 0 if sum_s > prev_s else min(int(existing_act["consecutive_failures"]), inc_consec)
                    merged_last = max(str(existing_act["last_used_at"]), inc_last_used)
                    merged_intent = str(existing_act["intent"]) or intent
                    conn.execute(
                        """
                        UPDATE actions
                        SET intent = ?,
                            success_count = ?,
                            fail_count = ?,
                            consecutive_failures = ?,
                            expired = ?,
                            last_used_at = ?
                        WHERE action_id = ?
                        """,
                        (
                            merged_intent,
                            sum_s,
                            sum_f,
                            merged_consec,
                            merged_expired,
                            merged_last,
                            int(existing_act["action_id"]),
                        ),
                    )
                actions_merged += 1

    log.info(
        "已從 %s 匯入畫面流程圖（共 %d 個畫面、合併 %d 條動作記錄）",
        src_dir,
        screens_imported,
        actions_merged,
    )
    return {
        "in_dir": str(src_dir),
        "screens_imported": screens_imported,
        "actions_merged": actions_merged,
    }
