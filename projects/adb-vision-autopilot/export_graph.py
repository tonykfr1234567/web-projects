r"""畫面流程圖 JSON 匯出工具（對應【四、2】）。

將本機 SQLite 資料庫 `screen_graph.db` 匯出成「一個畫面一個 JSON 檔」（`screen_graph/<screen_id>.json`），
供 Git 版控同步與跨電腦合併（不同電腦成功／失敗次數自動相加、不互相覆蓋）。

使用方式：
  .\.venv\Scripts\python.exe export_graph.py
  .\.venv\Scripts\python.exe export_graph.py --out-dir screen_graph --host workstation_b
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from wos_bot.config_loader import PROJECT_ROOT
from wos_bot.graph_sync import export_graph_to_dir
from wos_bot.screen_graph import ScreenGraphDB


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        if s is not None and hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="匯出 screen_graph.db 為逐畫面 JSON 檔案")
    parser.add_argument(
        "--db",
        type=str,
        default=str(PROJECT_ROOT / "screen_graph.db"),
        help="來源 SQLite 資料庫路徑（預設 screen_graph.db）",
    )
    parser.add_argument(
        "--out-dir",
        type=str,
        default=str(PROJECT_ROOT / "screen_graph"),
        help="目標 JSON 資料夾路徑（預設 screen_graph/）",
    )
    parser.add_argument(
        "--host",
        type=str,
        default="",
        help="選填本機識別名稱（預設自動讀取電腦名稱）",
    )
    args = parser.parse_args()

    db = ScreenGraphDB(db_path=Path(args.db), project_root=PROJECT_ROOT)
    res = export_graph_to_dir(
        graph_db=db,
        out_dir=Path(args.out_dir),
        host_id=args.host.strip() or None,
    )
    if sys.stdout is not None:
        print(json.dumps(res, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
