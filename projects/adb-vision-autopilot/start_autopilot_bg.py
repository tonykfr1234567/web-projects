"""以無視窗背景程序啟動無盡冬日腳本（不呼叫 Win32 ShowWindow P/Invoke，避免卡巴斯基啟發式誤判與視窗閃爍）。"""
from __future__ import annotations
import argparse
import subprocess
from pathlib import Path

DEFAULT_DST = str(Path(__file__).resolve().parent)
CREATE_NO_WINDOW = 0x08000000
DETACHED_PROCESS = 0x00000008


def launch(script_name: str, work_dir: Path, serial: str) -> int:
    target = work_dir / script_name
    if not target.exists():
        raise FileNotFoundError(f"找不到腳本：{target}")
    (work_dir / "bridge").mkdir(parents=True, exist_ok=True)
    (work_dir / "logs").mkdir(parents=True, exist_ok=True)
    (work_dir / "screens").mkdir(parents=True, exist_ok=True)
    stop_file = work_dir / "bridge" / "STOP"
    if script_name == "autopilot.ps1" and stop_file.exists():
        stop_file.unlink(missing_ok=True)
    proc = subprocess.Popen(
        [
            "powershell.exe",
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
            str(target),
            "-Dir",
            str(work_dir),
            "-Serial",
            serial,
        ],
        cwd=str(work_dir),
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=CREATE_NO_WINDOW | DETACHED_PROCESS,
        close_fds=True,
    )
    return proc.pid


def main() -> None:
    parser = argparse.ArgumentParser(description="背景無視窗啟動無盡冬日腳本")
    parser.add_argument("--script", default="autopilot.ps1", help="要啟動的 .ps1 檔名")
    parser.add_argument("--dir", default=DEFAULT_DST, help="專案資料夾路徑（預設為腳本所在目錄）")
    parser.add_argument("--serial", default="127.0.0.1:21503", help="ADB 裝置序號")
    args = parser.parse_args()
    pid = launch(args.script, Path(args.dir).resolve(), args.serial)
    print(f"已在背景啟動 {args.script}（PID={pid}，無視窗）")


if __name__ == "__main__":
    main()
