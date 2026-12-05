"""《無盡冬日》背景自動駕駛一鍵啟動／停止控制器（整合 30 秒自我守護＋啟動成功桌面提示視窗）。

特性：
1. 透過 Windows WMI (Win32_Process.Create) 脫離終端機工作物件（Job Object）獨立啟動 `guardian_30s.py`，
   確保不論從桌面雙擊或從開發工具啟動，背景自動駕駛都不會隨視窗關閉而中斷。
2. `guardian_30s.py` 每 30 秒檢查主程序是否存活；`run_bot.py` 內部每 30 秒檢查模擬器是否無人手動操作，
   無人操作時立即繼續遊玩、練兵與自我訓練流程圖。
3. 雙擊啟動／停止時彈出置頂繁體中文提示視窗（6 秒自動關閉）。
"""

from __future__ import annotations

import argparse
import ctypes
import json
import subprocess
import sys
import time
from pathlib import Path

CREATE_NO_WINDOW = 0x08000000
DETACHED_PROCESS = 0x00000008
MB_OK = 0x00000000
MB_ICONINFORMATION = 0x00000040
MB_ICONERROR = 0x00000010
MB_TOPMOST = 0x00040000
RUN_REG_PATH = r"Software\Microsoft\Windows\CurrentVersion\Run"
RUN_REG_VALUE = "WhiteoutSurvivalAutopilot"


def _resolve_root() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parent


def _build_guardian_command(root: Path) -> tuple[str, list[str]]:
    if getattr(sys, "frozen", False):
        bg_exe = root / "wos_autopilot_bg.exe"
        exe = bg_exe if bg_exe.exists() else (root / "wos_autopilot.exe")
        cmd_line = f'"{exe}" --tool guardian_30s'
        raw_cmd = [str(exe), "--tool", "guardian_30s"]
    else:
        pyw = root / ".venv" / "Scripts" / "pythonw.exe"
        exe = pyw if pyw.exists() else Path(sys.executable)
        cmd_line = f'"{exe}" "{root / "guardian_30s.py"}"'
        raw_cmd = [str(exe), str(root / "guardian_30s.py")]
    return cmd_line, raw_cmd


def _set_windows_autostart(root: Path, enable: bool) -> bool:
    """寫入／移除目前使用者的 Windows 登入自動啟動項，確保電腦重開機後自動恢復 24 小時守護與遊玩。"""
    try:
        import winreg

        cmd_line, _ = _build_guardian_command(root)
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_REG_PATH, 0, winreg.KEY_SET_VALUE) as key:
            if enable:
                winreg.SetValueEx(key, RUN_REG_VALUE, 0, winreg.REG_SZ, cmd_line)
            else:
                try:
                    winreg.DeleteValue(key, RUN_REG_VALUE)
                except FileNotFoundError:
                    pass
        return True
    except Exception:
        return False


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


def _terminate_pid(pid: int) -> None:
    """連同 uv .venv 雙層 pythonw.exe 子程序樹一併強制終止，徹底杜絕孤兒程序搶佔 scrcpy 視訊埠！"""
    if pid <= 0 or not _is_pid_alive(pid):
        return
    try:
        subprocess.run(
            ["taskkill.exe", "/F", "/T", "/PID", str(int(pid))],
            creationflags=CREATE_NO_WINDOW,
            capture_output=True,
            timeout=5.0,
            check=False,
        )
    except Exception:
        pass
    if _is_pid_alive(pid):
        kernel32 = ctypes.windll.kernel32
        handle = kernel32.OpenProcess(0x0001, False, int(pid))
        if handle:
            try:
                kernel32.TerminateProcess(handle, 0)
            finally:
                kernel32.CloseHandle(handle)


def _show_popup(title: str, message: str, timeout_ms: int = 6000, is_error: bool = False) -> None:
    flags = MB_OK | (MB_ICONERROR if is_error else MB_ICONINFORMATION) | MB_TOPMOST
    try:
        user32 = ctypes.windll.user32
        msg_timeout = getattr(user32, "MessageBoxTimeoutW", None)
        if msg_timeout is not None:
            msg_timeout(0, message, title, flags, 0, int(timeout_ms))
            return
        user32.MessageBoxW(0, message, title, flags)
    except Exception:
        pass


def _spawn_job_free_guardian(root: Path) -> None:
    """以 WMI Win32_Process.Create 建立不受父程序 Job Object 束縛的獨立背景守護程序。"""
    cmd_line, raw_cmd = _build_guardian_command(root)

    ps_cmd = (
        "$cl = '" + cmd_line.replace("'", "''") + "'; "
        "$wd = '" + str(root).replace("'", "''") + "'; "
        "$res = Invoke-CimMethod -ClassName Win32_Process -MethodName Create "
        "-Arguments @{ CommandLine = $cl; CurrentDirectory = $wd }; "
        "if ($null -eq $res -or $res.ReturnValue -ne 0) { exit 2 }"
    )
    try:
        r = subprocess.run(
            ["powershell.exe", "-NoProfile", "-Command", ps_cmd],
            cwd=str(root),
            creationflags=CREATE_NO_WINDOW,
            capture_output=True,
            timeout=8.0,
        )
        if r.returncode == 0:
            return
    except Exception:
        pass

    subprocess.Popen(
        raw_cmd,
        cwd=str(root),
        creationflags=CREATE_NO_WINDOW | DETACHED_PROCESS,
        close_fds=True,
    )


def start_bot(silent: bool = False) -> int:
    root = _resolve_root()
    logs_dir = root / "logs"
    logs_dir.mkdir(parents=True, exist_ok=True)
    stop_file = logs_dir / "STOP_PY_BOT"
    pid_file = logs_dir / "run_bot.pid"
    guard_file = logs_dir / "guardian.pid"

    # 若已有舊實例在跑，先送 STOP 讓舊實例乾淨釋放 scrcpy 視訊串流埠，再重新啟動最新版
    old_bot_pid = 0
    if pid_file.exists():
        try:
            old_bot_pid = int(pid_file.read_text(encoding="utf-8").strip())
        except Exception:
            old_bot_pid = 0
    old_guard_pid = 0
    if guard_file.exists():
        try:
            old_guard_pid = int(guard_file.read_text(encoding="utf-8").strip())
        except Exception:
            old_guard_pid = 0

    if (old_bot_pid > 0 and _is_pid_alive(old_bot_pid)) or (old_guard_pid > 0 and _is_pid_alive(old_guard_pid)):
        stop_file.write_text("STOP", encoding="utf-8")
        deadline_stop = time.perf_counter() + 5.0
        while time.perf_counter() < deadline_stop:
            if not _is_pid_alive(old_bot_pid) and not _is_pid_alive(old_guard_pid):
                break
            time.sleep(0.25)
        if _is_pid_alive(old_guard_pid):
            _terminate_pid(old_guard_pid)
        if _is_pid_alive(old_bot_pid):
            _terminate_pid(old_bot_pid)
            time.sleep(0.4)

    stop_file.unlink(missing_ok=True)
    pid_file.unlink(missing_ok=True)
    guard_file.unlink(missing_ok=True)
    autostart_ok = _set_windows_autostart(root, enable=True)
    _spawn_job_free_guardian(root)

    active_pid = 0
    guard_pid = 0
    wait_sec = 45.0 if getattr(sys, "frozen", False) else 15.0
    deadline = time.perf_counter() + wait_sec
    while time.perf_counter() < deadline:
        time.sleep(0.3)
        if guard_file.exists():
            try:
                gp = int(guard_file.read_text(encoding="utf-8").strip())
                if gp > 0 and _is_pid_alive(gp):
                    guard_pid = gp
            except Exception:
                pass
        if pid_file.exists():
            try:
                cand = int(pid_file.read_text(encoding="utf-8").strip())
                if cand > 0 and cand != old_bot_pid and _is_pid_alive(cand):
                    active_pid = cand
                    break
            except Exception:
                pass

    if active_pid > 0 and _is_pid_alive(active_pid):
        if sys.stdout is not None:
            print(
                json.dumps(
                    {
                        "status": "started",
                        "pid": active_pid,
                        "guardian_pid": guard_pid,
                        "autostart_registered": autostart_ok,
                        "root": str(root),
                    },
                    ensure_ascii=False,
                )
            )
        if not silent:
            _show_popup(
                "《無盡冬日》自動駕駛啟動成功",
                f"✅ 背景自動駕駛與 30 秒自我守護已啟動成功！\n\n"
                f"• 主程序編號：{active_pid}（守護編號：{guard_pid}）\n"
                f"• 開機自動接續：電腦重開機登入後自動恢復守護與遊玩\n"
                f"• 主城懸浮氣泡：看到圖像立即秒點\n"
                f"• 每 30 秒自我檢查：確認遊戲沒人手動操作，就立刻繼續玩、繼續練兵與自我訓練！\n"
                f"• 真人操作讓位：你手動點模擬器時自動讓位 30 秒不搶手\n\n"
                f"想暫停時，請雙擊桌面「關閉遊戲」。\n"
                f"（此提示視窗將於 6 秒後自動關閉）",
                timeout_ms=6000,
                is_error=False,
            )
        return 0

    if sys.stdout is not None:
        print(json.dumps({"status": "failed", "guardian_pid": guard_pid, "root": str(root)}, ensure_ascii=False))
    if not silent:
        _show_popup(
            "《無盡冬日》自動駕駛啟動失敗",
            "❌ 背景程序未能啟動，請檢查逍遙模擬器是否已開啟，或查看紀錄檔資料夾。",
            timeout_ms=8000,
            is_error=True,
        )
    return 1


def _cleanup_leftover_bot_processes(root: Path) -> None:
    """清理殘留的無盡冬日 scrcpy／getevent 與孤兒程序（靜默無視窗）。"""
    ps_clean = (
        "Get-CimInstance Win32_Process -Filter \"Name='adb.exe' OR Name='pythonw.exe'\" -ErrorAction SilentlyContinue | "
        "Where-Object { ($_.CommandLine -like '*scrcpy-server-wos.jar*') -or ($_.CommandLine -like '*getevent*') -or "
        "($_.CommandLine -like '*whiteout-survival-autopilot*run_bot.py*') -or ($_.CommandLine -like '*whiteout-survival-autopilot*guardian_30s.py*') } | "
        "ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
    )
    try:
        subprocess.run(
            ["powershell.exe", "-NoProfile", "-Command", ps_clean],
            cwd=str(root),
            creationflags=CREATE_NO_WINDOW,
            capture_output=True,
            timeout=6.0,
            check=False,
        )
    except Exception:
        pass


def _stop_game_app(root: Path) -> None:
    """靜默關閉模擬器內的《無盡冬日》遊戲（若模擬器未開啟則安全略過）。"""
    try:
        from wos_bot.adb_client import resolve_memu_tool
        from wos_bot.config_loader import load_config

        cfg = load_config(root / "config.yaml")
        emu = cfg.get("emulator") or {}
        adb_exe = str(resolve_memu_tool("adb.exe", emu.get("adb_path", "")))
        pkg = str(emu.get("game_package", "com.gof.china"))
        serials = [
            str(inst.get("adb_serial", "127.0.0.1:21503"))
            for inst in (cfg.get("instances") or [])
            if inst.get("enabled", False)
        ] or ["127.0.0.1:21503"]
        for serial in serials:
            subprocess.run(
                [adb_exe, "-s", serial, "shell", "am", "force-stop", pkg],
                creationflags=CREATE_NO_WINDOW,
                capture_output=True,
                timeout=5.0,
                check=False,
            )
    except Exception:
        pass


def stop_bot(silent: bool = False, stop_game: bool = False) -> int:
    root = _resolve_root()
    logs_dir = root / "logs"
    logs_dir.mkdir(parents=True, exist_ok=True)
    stop_file = logs_dir / "STOP_PY_BOT"
    pid_file = logs_dir / "run_bot.pid"
    guard_file = logs_dir / "guardian.pid"

    target_pid = 0
    if pid_file.exists():
        try:
            target_pid = int(pid_file.read_text(encoding="utf-8").strip())
        except Exception:
            target_pid = 0
    guard_pid = 0
    if guard_file.exists():
        try:
            guard_pid = int(guard_file.read_text(encoding="utf-8").strip())
        except Exception:
            guard_pid = 0

    _set_windows_autostart(root, enable=False)
    stop_file.write_text("STOP", encoding="utf-8")

    deadline = time.perf_counter() + 4.5
    while time.perf_counter() < deadline:
        if not _is_pid_alive(target_pid) and not _is_pid_alive(guard_pid):
            break
        time.sleep(0.25)

    if _is_pid_alive(guard_pid):
        _terminate_pid(guard_pid)
    if _is_pid_alive(target_pid):
        _terminate_pid(target_pid)
        time.sleep(0.3)

    _cleanup_leftover_bot_processes(root)
    pid_file.unlink(missing_ok=True)
    guard_file.unlink(missing_ok=True)
    if stop_game:
        _stop_game_app(root)

    if sys.stdout is not None:
        print(
            json.dumps(
                {"status": "stopped", "previous_pid": target_pid, "guardian_pid": guard_pid, "stop_game": stop_game},
                ensure_ascii=False,
            )
        )
    if not silent:
        extra_msg = "並已關閉《無盡冬日》遊戲！" if stop_game else "！"
        _show_popup(
            "《無盡冬日》自動駕駛已停止",
            f"🛑 背景自動駕駛與 30 秒自我守護已安全停止{extra_msg}\n\n"
            "若要恢復自動遊玩與訓練，請雙擊桌面「啟用遊戲」。\n"
            "（此提示視窗將於 4 秒後自動關閉）",
            timeout_ms=4000,
            is_error=False,
        )
    return 0


def main(argv: list[str] | None = None) -> int:
    for s in (sys.stdout, sys.stderr):
        if s is not None and hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="《無盡冬日》背景自動駕駛啟動／停止控制器")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--start", action="store_true", help="啟動背景自動駕駛與 30 秒守護")
    group.add_argument("--stop", action="store_true", help="安全停止背景自動駕駛與 30 秒守護")
    parser.add_argument("--stop-game", action="store_true", help="停止時一併關閉模擬器內的《無盡冬日》遊戲")
    parser.add_argument("--silent", action="store_true", help="靜默執行，不彈出任何桌面提示視窗")
    args = parser.parse_args(argv)

    if args.start:
        return start_bot(silent=args.silent)
    return stop_bot(silent=args.silent, stop_game=args.stop_game)


if __name__ == "__main__":
    raise SystemExit(main())
