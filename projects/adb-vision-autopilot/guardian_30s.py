"""《無盡冬日》30 秒外部自我守護常駐程序（guardian_30s.py）。

每 30 秒自動檢查自己（run_bot.py 自動駕駛主程序）是否在執行：
- 若未收到使用者手動停止訊號（logs/STOP_PY_BOT 不存在），且偵測到主程序未執行或異常退出，
  立即在無視窗背景重新拉起自動駕駛主程序，確保 24 小時不中斷地「無人操作就繼續玩、繼續訓練」。
"""

from __future__ import annotations

import ctypes
import datetime as dt
import os
import subprocess
import sys
import time
from pathlib import Path

CREATE_NO_WINDOW = 0x08000000
DETACHED_PROCESS = 0x00000008


def _resolve_root() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parent


def _is_pid_alive(pid: int) -> bool:
    if pid <= 0:
        return False
    PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
    STILL_ACTIVE = 259
    kernel32 = ctypes.windll.kernel32
    handle = kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, int(pid))
    if not handle:
        return False
    try:
        exit_code = ctypes.c_ulong(0)
        if kernel32.GetExitCodeProcess(handle, ctypes.byref(exit_code)):
            return exit_code.value == STILL_ACTIVE
        return True
    finally:
        kernel32.CloseHandle(handle)


def _log(logs_dir: Path, msg: str) -> None:
    try:
        ts = dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        with (logs_dir / "guardian_30s.log").open("a", encoding="utf-8") as f:
            f.write(f"{ts} [guardian_30s] {msg}\n")
    except Exception:
        pass


def _spawn_bot(root: Path) -> int:
    if getattr(sys, "frozen", False):
        bg_exe = root / "wos_autopilot_bg.exe"
        cmd = [str(bg_exe)] if bg_exe.exists() else [str(root / "wos_autopilot.exe")]
    else:
        pyw = root / ".venv" / "Scripts" / "pythonw.exe"
        py_exe = pyw if pyw.exists() else Path(sys.executable)
        cmd = [str(py_exe), str(root / "run_bot.py")]

    proc = subprocess.Popen(
        cmd,
        cwd=str(root),
        creationflags=CREATE_NO_WINDOW | DETACHED_PROCESS,
        close_fds=True,
    )
    return int(proc.pid)


def _terminate_pid(pid: int) -> None:
    if pid <= 0:
        return
    try:
        subprocess.run(
            ["taskkill", "/PID", str(pid), "/T", "/F"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=8,
            creationflags=CREATE_NO_WINDOW,
            check=False,
        )
    except Exception:
        pass


def _is_log_stalled(logs_dir: Path, stale_sec: float = 420.0) -> tuple[bool, float]:
    """v6.14 心跳死鎖偵測：若今日主日誌超過 stale_sec 秒無任何寫入（且非真人操作暫停中），判定主程序阻塞卡死。"""
    today_log = logs_dir / f"{dt.datetime.now().strftime('%Y-%m-%d')}.log"
    if not today_log.exists():
        return False, 0.0
    try:
        age = time.time() - today_log.stat().st_mtime
        if age < stale_sec:
            return False, age
        # 若最後幾行顯示真人操作暫停中或緊急暫停中，則不強制重啟，尊重暫停保護
        tail = today_log.read_text(encoding="utf-8", errors="replace").splitlines()[-5:]
        joined = "\n".join(tail)
        if any(k in joined for k in ("真人操作", "暫停自動駕駛", "緊急暫停")):
            return False, age
        return True, age
    except Exception:
        return False, 0.0


def _should_stop(stop_file: Path) -> bool:
    """只有收到使用者明確按下的 STOP 訊號才結束守護；內部重啟（RESTART）不退出守護程序。"""
    if not stop_file.exists():
        return False
    try:
        txt = stop_file.read_text(encoding="utf-8").strip().upper()
        return txt == "STOP"
    except Exception:
        return False


def main() -> int:
    root = _resolve_root()
    logs_dir = root / "logs"
    logs_dir.mkdir(parents=True, exist_ok=True)
    stop_file = logs_dir / "STOP_PY_BOT"
    bot_pid_file = logs_dir / "run_bot.pid"
    guard_pid_file = logs_dir / "guardian.pid"

    # 作業系統級單一實例互斥鎖（Mutex）：徹底防止雙擊或開機自啟同時跑出兩套守護程序！
    _mutex_handle = None
    if os.name == "nt":
        _mutex_handle = ctypes.windll.kernel32.CreateMutexW(None, False, "Local\\WhiteoutSurvivalAutopilot_GuardianMutex")
        if ctypes.windll.kernel32.GetLastError() == 183:  # ERROR_ALREADY_EXISTS
            return 0

    # 確保單一守護程序實例：若已有其他存活中的 guardian_30s，直接乾淨退出
    if guard_pid_file.exists():
        try:
            existing = int(guard_pid_file.read_text(encoding="utf-8").strip())
            if existing > 0 and existing != os.getpid() and _is_pid_alive(existing):
                return 0
        except Exception:
            pass

    guard_pid_file.write_text(str(os.getpid()), encoding="utf-8")
    _log(logs_dir, f"30 秒自我檢查守護已啟動 (guardian_pid={os.getpid()})")

    try:
        while not _should_stop(stop_file):
            bot_pid = 0
            if bot_pid_file.exists():
                try:
                    bot_pid = int(bot_pid_file.read_text(encoding="utf-8").strip())
                except Exception:
                    bot_pid = 0

            need_spawn = bot_pid <= 0 or bot_pid in (os.getpid(), os.getppid()) or not _is_pid_alive(bot_pid)
            if not need_spawn:
                stalled, stale_age = _is_log_stalled(logs_dir, stale_sec=420.0)
                if stalled:
                    _log(logs_dir, f"偵測到主程序 (pid={bot_pid}) 日誌已 {int(stale_age)} 秒無心跳疑似管道阻塞，強制回收重啟！")
                    _terminate_pid(bot_pid)
                    time.sleep(1.5)
                    need_spawn = True

            if need_spawn:
                new_pid = _spawn_bot(root)
                _log(logs_dir, f"檢查發現自動駕駛主程序未執行或阻塞回收，已立即自動拉起繼續玩與訓練 (spawn_pid={new_pid})")
                # 給予主程序最多 8 秒寫入 run_bot.pid
                for _ in range(16):
                    if _should_stop(stop_file):
                        break
                    if bot_pid_file.exists():
                        try:
                            cur = int(bot_pid_file.read_text(encoding="utf-8").strip())
                            if cur > 0 and _is_pid_alive(cur):
                                break
                        except Exception:
                            pass
                    time.sleep(0.5)

            # 每 30 秒檢查自己一次（每 0.5 秒分段檢查 STOP 訊號，確保按停止 1 秒內退場）
            slept = 0.0
            while slept < 30.0 and not _should_stop(stop_file):
                time.sleep(0.5)
                slept += 0.5
    finally:
        try:
            if guard_pid_file.exists() and guard_pid_file.read_text(encoding="utf-8").strip() == str(os.getpid()):
                guard_pid_file.unlink(missing_ok=True)
        except Exception:
            pass
        _log(logs_dir, "收到停止訊號，30 秒自我檢查守護已安全停止")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
