"""《無盡冬日》Python 3.11 + scrcpy 多實例背景自動駕駛主入口。

使用方式（全程背景無頭執行，不跳任何視窗）：
  單輪執行全部啟用任務：python run_bot.py --once
  單輪執行指定任務：    python run_bot.py --once --tasks collect_resources,alliance_help_donate,gather_resources
  常駐排程背景執行：    START_PY_BOT.bat（底層以 pythonw.exe 無視窗常駐）
  安全停止背景常駐：    STOP_PY_BOT.bat（建立 logs/STOP_PY_BOT 訊號檔）
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import threading
import time
from pathlib import Path
from typing import Any

# v6.31 Benchmark X1：載入 numpy/OpenBLAS 前先鎖定 4 執行緒（實測啟動期立省 385 MB 私有提交記憶體！）
os.environ.setdefault("OPENBLAS_NUM_THREADS", "4")
os.environ.setdefault("MKL_NUM_THREADS", "4")

PROJECT_ROOT_EARLY = Path(__file__).resolve().parent if not getattr(sys, "frozen", False) else Path(sys.executable).resolve().parent
PID_FILE = PROJECT_ROOT_EARLY / "logs" / "run_bot.pid"
EARLY_STOP_FILE = PROJECT_ROOT_EARLY / "logs" / "STOP_PY_BOT"


def _is_pid_alive(pid: int) -> bool:
    if pid <= 0:
        return False
    import ctypes

    handle = ctypes.windll.kernel32.OpenProcess(0x1000, False, int(pid))
    if not handle:
        return False
    try:
        code = ctypes.c_ulong(0)
        if ctypes.windll.kernel32.GetExitCodeProcess(handle, ctypes.byref(code)):
            return code.value == 259
        return True
    finally:
        ctypes.windll.kernel32.CloseHandle(handle)


def _stop_previous_bot_gracefully() -> None:
    """若已有舊的常駐程序執行中，先透過 STOP 訊號檔請舊程序在 2 秒內乾淨釋放 scrcpy 埠，避免埠號衝突。"""
    if not PID_FILE.exists():
        return
    try:
        old_pid = int(PID_FILE.read_text(encoding="utf-8").strip())
    except Exception:
        old_pid = 0
    if old_pid <= 0 or old_pid == os.getpid() or not _is_pid_alive(old_pid):
        return
    EARLY_STOP_FILE.parent.mkdir(parents=True, exist_ok=True)
    EARLY_STOP_FILE.write_text("RESTART", encoding="utf-8")
    time.sleep(1.5)
    EARLY_STOP_FILE.unlink(missing_ok=True)


def _worker_entry(
    ctx: Any,
    only_tasks: list[str] | None,
    once: bool,
    results_out: dict[str, Any],
) -> None:
    from wos_bot.scheduler import InstanceTaskScheduler

    try:
        ctx.start(enforce_resolution=True)
        sched = InstanceTaskScheduler(ctx, only_tasks=only_tasks)
        if once:
            results_out[ctx.name] = sched.run_once()
        else:
            sched.run_forever()
            results_out[ctx.name] = {"status": "stopped_cleanly"}
    except Exception as exc:
        ctx.logger.exception("實例 %s 執行發生未預期例外：%s", ctx.name, exc)
        results_out[ctx.name] = {"error": str(exc)}
    finally:
        ctx.stop()


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        if s is not None and hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="《無盡冬日》自動遊戲腳本主程式")
    parser.add_argument("--instance", type=str, default="", help="僅執行指定實例（例如 instance_0）")
    parser.add_argument("--tasks", type=str, default="", help="逗號分隔之指定任務清單")
    parser.add_argument("--once", action="store_true", help="僅執行一輪即退出（適合測試與單次觸發）")
    parser.add_argument("--dry-run", action="store_true", help="零點擊安全演練模式")
    args = parser.parse_args()

    _bot_mutex = None
    if not args.once and not args.dry_run:
        _stop_previous_bot_gracefully()
        if os.name == "nt":
            import ctypes as _ct

            _bot_mutex = _ct.windll.kernel32.CreateMutexW(None, False, "Local\\WhiteoutSurvivalAutopilot_BotMutex")
            if _ct.windll.kernel32.GetLastError() == 183:  # ERROR_ALREADY_EXISTS
                print("偵測到另一個自動駕駛主程序已在執行中，為保護 scrcpy 視訊串流埠不衝突，自動退出重複實例。")
                return 0
        PID_FILE.parent.mkdir(parents=True, exist_ok=True)
        PID_FILE.write_text(str(os.getpid()), encoding="utf-8")
    elif EARLY_STOP_FILE.exists():
        # 僅在無常駐背景程序存活時才清除停止訊號檔，避免干擾正在收尾退出的舊常駐程序
        old_p = 0
        if PID_FILE.exists():
            try:
                old_p = int(PID_FILE.read_text(encoding="utf-8").strip())
            except Exception:
                old_p = 0
        if old_p <= 0 or not _is_pid_alive(old_p):
            EARLY_STOP_FILE.unlink(missing_ok=True)

    # 先寫入 PID 檔再載入視覺與 OCR 模組，確保開機冷啟動時一鍵啟動器能在 1 秒內立即確認主程序存活
    from wos_bot.config_loader import load_config
    from wos_bot.instance_runner import build_instance_contexts

    cfg = load_config()
    only_inst = args.instance.strip() or None
    only_tasks = [t.strip() for t in args.tasks.split(",") if t.strip()] or None

    ctxs = build_instance_contexts(cfg, only_instance=only_inst, dry_run=args.dry_run)
    if not ctxs:
        print("沒有任何啟用中的模擬器實例（請檢查 config.yaml 的 instances 設定）")
        return 1

    results: dict[str, Any] = {}
    try:
        if len(ctxs) == 1:
            _worker_entry(ctxs[0], only_tasks=only_tasks, once=args.once, results_out=results)
        else:
            threads = [
                threading.Thread(
                    target=_worker_entry,
                    args=(c, only_tasks, args.once, results),
                    name=f"bot-{c.name}",
                    daemon=False,
                )
                for c in ctxs
            ]
            for t in threads:
                t.start()
            for t in threads:
                t.join()
    finally:
        if not args.once and not args.dry_run:
            try:
                if PID_FILE.exists() and PID_FILE.read_text(encoding="utf-8").strip() == str(os.getpid()):
                    PID_FILE.unlink(missing_ok=True)
            except Exception:
                pass

    if args.once and sys.stdout is not None:
        print(json.dumps(results, ensure_ascii=False, indent=2))
    return 0 if all("error" not in v for v in results.values() if isinstance(v, dict)) else 1


if __name__ == "__main__":
    raise SystemExit(main())
