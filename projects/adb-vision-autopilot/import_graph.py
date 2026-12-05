r"""畫面流程圖 JSON 匯入與多電腦合併工具（對應【四、2】）。

將 `screen_graph/*.json` 匯入並無損合併至本機 `screen_graph.db`：
- 兩台電腦的記錄合併時，成功次數（success_count）與失敗次數（fail_count）自動相加，不互相覆蓋。
- 同一台電腦重新啟動自動匯入自身先前匯出的 JSON 時保持冪等，不重複膨脹計數。

使用方式：
  .\.venv\Scripts\python.exe import_graph.py
  .\.venv\Scripts\python.exe import_graph.py --in-dir screen_graph
  .\.venv\Scripts\python.exe import_graph.py --in-dir D:\other_pc_graph --source-host PC_B
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from wos_bot.config_loader import PROJECT_ROOT
from wos_bot.graph_sync import import_graph_from_dir
from wos_bot.screen_graph import ScreenGraphDB


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        if s is not None and hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="從逐畫面 JSON 檔匯入並無損合併至 screen_graph.db")
    parser.add_argument(
        "--db",
        type=str,
        default=str(PROJECT_ROOT / "screen_graph.db"),
        help="目標 SQLite 資料庫路徑（預設 screen_graph.db）",
    )
    parser.add_argument(
        "--in-dir",
        type=str,
        default=str(PROJECT_ROOT / "screen_graph"),
        help="來源 JSON 資料夾路徑（預設 screen_graph/）",
    )
    parser.add_argument(
        "--source-host",
        type=str,
        default="",
        help="選填：指定外部來源主機名稱（跨目錄合併無分帳 JSON 時使用）",
    )
    parser.add_argument(
        "--additive",
        action="store_true",
        help="選填：強制將來源成功／失敗次數以純加法累加至對應主機分帳",
    )
    args = parser.parse_args()

    db = ScreenGraphDB(db_path=Path(args.db), project_root=PROJECT_ROOT)
    res = import_graph_from_dir(
        graph_db=db,
        in_dir=Path(args.in_dir),
        source_host=args.source_host.strip() or None,
        additive=args.additive,
    )
    if sys.stdout is not None:
        print(json.dumps(res, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
