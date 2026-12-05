"""ADB 與逍遙模擬器（MEmu）無視窗控制層。

負責：
- 無視窗執行 adb / memuc 指令（強制 CREATE_NO_WINDOW 與逾時保護）
- 檢查模擬器解析度是否為 720x1280、DPI 320，不符時可用 memuc 自動修正並重開
- 提供點擊（含 ±5px 隨機偏移）、滑動、按鍵與擬人化隨機延遲（0.3–1.2s）
- 提供串流斷線時的 adb exec-out screencap 備援截圖
"""

from __future__ import annotations

import ctypes
import logging
import os
import random
import re
import subprocess
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Optional, Tuple

import cv2
import numpy as np

from .config_loader import PROJECT_ROOT

CREATE_NO_WINDOW = 0x08000000


def resolve_memu_tool(tool_name: str, configured_path: str | Path | None = None) -> Path:
    """跨電腦自動尋找逍遙模擬器（MEmu）或離線包內建之 adb.exe / memuc.exe。"""
    candidates: list[Path] = []
    if configured_path:
        candidates.append(Path(configured_path))
    # 離線打包內建之 vendor/adb/adb.exe 備援
    candidates.append(PROJECT_ROOT / "vendor" / "adb" / tool_name)
    for drive in ("D:", "C:", "E:", "F:"):
        candidates.append(Path(f"{drive}\\Program Files\\Microvirt\\MEmu\\{tool_name}"))
        candidates.append(Path(f"{drive}\\Program Files (x86)\\Microvirt\\MEmu\\{tool_name}"))

    # 從 Windows 登錄檔讀取 MEmu 安裝位置（新電腦自訂安裝路徑時也能自動找到）
    try:
        import winreg

        for reg_path in (
            r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\MEmu",
            r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\MEmu",
        ):
            try:
                with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, reg_path) as key:
                    loc, _ = winreg.QueryValueEx(key, "InstallLocation")
                    if loc:
                        candidates.append(Path(str(loc)) / "MEmu" / tool_name)
                        candidates.append(Path(str(loc)) / tool_name)
            except OSError:
                continue
    except ImportError:
        pass

    for cand in candidates:
        if cand.exists():
            return cand
    return Path(configured_path) if configured_path else candidates[0]


@dataclass
class DisplaySpec:
    width: int
    height: int
    dpi: int


class AdbClient:
    """單一 MEmu 模擬器實例的 ADB 與 memuc 控制封裝。"""

    def __init__(
        self,
        adb_path: str | Path,
        memuc_path: str | Path,
        serial: str = "127.0.0.1:21503",
        memu_index: int = 0,
        offset_px: int = 5,
        delay_min_sec: float = 0.3,
        delay_max_sec: float = 1.2,
        logger: Optional[logging.Logger] = None,
    ) -> None:
        self.adb_path = str(resolve_memu_tool("adb.exe", adb_path))
        self.memuc_path = str(resolve_memu_tool("memuc.exe", memuc_path))
        self.serial = serial
        self.memu_index = memu_index
        self.offset_px = offset_px
        self.delay_min_sec = delay_min_sec
        self.delay_max_sec = delay_max_sec
        self.log = logger or logging.getLogger(f"wos_bot.adb.{serial}")
        self._shell_lock = threading.Lock()
        self._shell_proc: Optional[subprocess.Popen] = None
        self._touch_mon_proc: Optional[subprocess.Popen] = None
        self._touch_mon_stop = threading.Event()
        self._bot_input_until_mono: float = 0.0
        self.last_human_touch_mono: float = 0.0
        self._fast_input: Optional[object] = None
        self._last_connect_ok_mono: float = 0.0
        self.fast_input_hits: int = 0
        self.shell_input_fallbacks: int = 0
        self._empty_screencap_streak: int = 0
        self._last_display_recover_mono: float = 0.0

    def attach_fast_input(self, controller: Optional[object]) -> None:
        """掛載低延遲觸控注入器（如 ScrcpyFrameStream v2.7 Control Socket），失敗時自動降級常駐 shell。"""
        self._fast_input = controller

    def start_human_touch_monitor(self) -> None:
        """背景監聽模擬器真實觸控事件（getevent），精準區分「真人手動操作」與「程式點擊」。"""
        if self._touch_mon_proc is not None and self._touch_mon_proc.poll() is None:
            return
        self._touch_mon_stop.clear()

        def _reader() -> None:
            while not self._touch_mon_stop.is_set():
                proc: Optional[subprocess.Popen] = None
                try:
                    proc = subprocess.Popen(
                        [self.adb_path, "-s", self.serial, "shell", "-tt", "getevent", "-lt"],
                        stdin=subprocess.PIPE,
                        stdout=subprocess.PIPE,
                        stderr=subprocess.DEVNULL,
                        creationflags=CREATE_NO_WINDOW,
                        bufsize=1,
                        text=True,
                        encoding="utf-8",
                        errors="ignore",
                    )
                    self._touch_mon_proc = proc
                    assert proc.stdout is not None
                    for line in proc.stdout:
                        if self._touch_mon_stop.is_set():
                            break
                        if ("ABS_MT_POSITION" in line) or ("BTN_TOUCH" in line):
                            now_m = time.perf_counter()
                            if now_m > self._bot_input_until_mono:
                                self.last_human_touch_mono = now_m
                except Exception:
                    pass
                finally:
                    if proc is not None:
                        try:
                            proc.kill()
                        except Exception:
                            pass
                if not self._touch_mon_stop.is_set():
                    time.sleep(2.0)

        threading.Thread(target=_reader, name=f"touch-mon-{self.serial}", daemon=True).start()

    def is_human_operating(self, window_sec: float = 30.0) -> bool:
        """回傳最近 window_sec 秒內是否有真人在模擬器上手動滑動或點擊。"""
        if self.last_human_touch_mono <= 0.0:
            return False
        return (time.perf_counter() - self.last_human_touch_mono) < window_sec

    def seconds_since_human_touch(self) -> float:
        if self.last_human_touch_mono <= 0.0:
            return 999999.0
        return max(0.0, time.perf_counter() - self.last_human_touch_mono)

    def _ensure_persistent_shell(self) -> subprocess.Popen:
        """維持常駐 adb shell 管道以省去每次建立 adb.exe 程序的開銷。"""
        if self._shell_proc is not None and self._shell_proc.poll() is None:
            return self._shell_proc
        self._shell_proc = subprocess.Popen(
            [self.adb_path, "-s", self.serial, "shell"],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            creationflags=CREATE_NO_WINDOW,
            bufsize=0,
        )
        return self._shell_proc

    def run_fast_shell(self, shell_cmd: str, timeout: float = 5.0) -> str:
        """透過常駐 adb shell 執行單行指令（內建 Windows readline 逾時看門狗，絕不無限阻塞；失敗自動退回單次 run_adb）。"""
        marker = f"__WOS_DONE_{random.randint(100000, 999999)}__"
        with self._shell_lock:
            timer: Optional[threading.Timer] = None
            timed_out = False
            try:
                proc = self._ensure_persistent_shell()
                assert proc.stdin is not None and proc.stdout is not None

                def _kill_hung_shell() -> None:
                    nonlocal timed_out
                    timed_out = True
                    try:
                        proc.kill()
                    except Exception:
                        pass

                timer = threading.Timer(max(1.5, float(timeout)), _kill_hung_shell)
                timer.daemon = True
                timer.start()

                payload = f"{shell_cmd}; echo {marker}\n".encode("utf-8")
                proc.stdin.write(payload)
                proc.stdin.flush()

                buf = bytearray()
                deadline = time.perf_counter() + timeout
                marker_bytes = marker.encode("ascii")
                while time.perf_counter() < deadline:
                    line = proc.stdout.readline()
                    if timed_out:
                        raise TimeoutError(f"常駐 adb shell 看門狗強制解鎖逾時 ({timeout}s): {shell_cmd}")
                    if not line:
                        raise ConnectionResetError("adb shell stdout EOF")
                    if marker_bytes in line:
                        return buf.decode("utf-8", errors="replace").strip()
                    buf.extend(line)
                raise TimeoutError(f"常駐 adb shell 逾時: {shell_cmd}")
            except Exception:
                self._kill_persistent_shell_only()
                return str(self.run_adb(["shell", shell_cmd], timeout=timeout))
            finally:
                if timer is not None:
                    timer.cancel()

    def _kill_persistent_shell_only(self) -> None:
        """僅重置常駐 adb shell 子程序（不關閉真人觸控監聽執行緒）。"""
        if self._shell_proc is not None:
            try:
                self._shell_proc.kill()
            except Exception:
                pass
            self._shell_proc = None

    def close(self) -> None:
        """關閉常駐 adb shell 與真人觸控監聽子程序。"""
        self._touch_mon_stop.set()
        if self._touch_mon_proc is not None:
            try:
                self._touch_mon_proc.kill()
            except Exception:
                pass
            self._touch_mon_proc = None
        if self._shell_proc is not None:
            try:
                self._shell_proc.kill()
                self._shell_proc.wait(timeout=1.5)
            except Exception:
                pass
            self._shell_proc = None

    def run_adb(
        self,
        args: list[str],
        timeout: float = 10.0,
        binary: bool = False,
        include_serial: bool = True,
    ) -> bytes | str:
        """以無視窗模式執行 adb 指令，逾時自動終止。"""
        cmd = [self.adb_path]
        if include_serial:
            cmd.extend(["-s", self.serial])
        cmd.extend(args)

        proc = subprocess.run(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=timeout,
            creationflags=CREATE_NO_WINDOW,
            check=False,
        )
        if proc.returncode != 0:
            err_msg = proc.stderr.decode("utf-8", errors="replace").strip()
            raise RuntimeError(f"ADB 指令失敗 ({' '.join(args)}): {err_msg}")
        if binary:
            return proc.stdout
        return proc.stdout.decode("utf-8", errors="replace")

    def run_memuc(self, args: list[str], timeout: float = 20.0) -> str:
        """以無視窗＋強制逾時保護執行 memuc.exe，防止卡死。"""
        cmd = [self.memuc_path, *args]
        si = None
        if os.name == "nt":
            si = subprocess.STARTUPINFO()
            si.dwFlags |= subprocess.STARTF_USESHOWWINDOW
            si.wShowWindow = 0
        proc = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            creationflags=CREATE_NO_WINDOW,
            startupinfo=si,
        )
        try:
            out, err = proc.communicate(timeout=timeout)
        except subprocess.TimeoutExpired as exc:
            proc.kill()
            raise TimeoutError(f"memuc 執行逾時 ({timeout}s): {' '.join(args)}") from exc

        text = out.decode("utf-8", errors="replace").strip()
        if proc.returncode != 0:
            err_txt = err.decode("utf-8", errors="replace").strip()
            raise RuntimeError(f"memuc 執行失敗 ({' '.join(args)}): {err_txt or text}")
        return text

    def _cleanup_zombie_memu_if_no_headless(self) -> bool:
        """若無任何 MEmuHeadless.exe 存活但殘留僵死 MEmu.exe／MEmuSVC.exe，先行清理以解除 memuc COM 死鎖。"""
        if os.name != "nt":
            return False
        try:
            r_hl = subprocess.run(
                ["tasklist.exe", "/FI", "IMAGENAME eq MEmuHeadless.exe", "/NH"],
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                creationflags=CREATE_NO_WINDOW,
                timeout=5.0,
                check=False,
            )
            if b"MEmuHeadless.exe" in r_hl.stdout:
                return False

            r_all = subprocess.run(
                ["tasklist.exe", "/FO", "CSV", "/NH"],
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                creationflags=CREATE_NO_WINDOW,
                timeout=5.0,
                check=False,
            )
            out_txt = r_all.stdout.decode("utf-8", errors="ignore")
            if not any(name in out_txt for name in ("MEmu.exe", "MEmuSVC.exe", "MEmuConsole.exe", "memuc.exe")):
                return False

            self.log.warning("偵測到殘留僵死 MEmu.exe／MEmuSVC.exe（無對應 MEmuHeadless.exe），自動清理以解除 memuc 死鎖...")
            subprocess.run(
                [
                    "taskkill.exe",
                    "/F",
                    "/IM",
                    "MEmu.exe",
                    "/IM",
                    "MEmuSVC.exe",
                    "/IM",
                    "MEmuConsole.exe",
                    "/IM",
                    "memuc.exe",
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=CREATE_NO_WINDOW,
                timeout=6.0,
                check=False,
            )
            time.sleep(1.5)
            return True
        except Exception as exc:
            self.log.warning("檢查／清理僵死 MEmu 程序時略過：%s", exc)
            return False

    def _hide_memu_windows_silently(self, duration_sec: float = 0.0) -> int:
        """僅於自動重啟模擬器時靜默隱藏 MEmu.exe／MEmuConsole.exe 視窗（維持零彈窗與 MainWindowHandle == 0）。"""
        if os.name != "nt":
            return 0
        hidden_total = 0
        deadline = time.perf_counter() + max(0.0, float(duration_sec))
        user32 = ctypes.windll.user32
        WNDENUMPROC = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)
        target_names = ('"memu.exe"', '"memuconsole.exe"')

        def _scan_once() -> int:
            pids: set[int] = set()
            try:
                r = subprocess.run(
                    ["tasklist.exe", "/FO", "CSV", "/NH"],
                    stdout=subprocess.PIPE,
                    stderr=subprocess.DEVNULL,
                    creationflags=CREATE_NO_WINDOW,
                    timeout=3.0,
                    check=False,
                )
                for line in r.stdout.decode("utf-8", errors="ignore").splitlines():
                    low = line.lower()
                    if any(low.startswith(tn) for tn in target_names):
                        parts = line.split(",")
                        if len(parts) >= 2:
                            try:
                                pids.add(int(parts[1].strip().strip('"')))
                            except ValueError:
                                pass
            except Exception:
                return 0
            if not pids:
                return 0
            count = 0

            def _cb(hwnd: int, _lparam: int) -> bool:
                nonlocal count
                if user32.IsWindowVisible(hwnd):
                    pid = ctypes.c_ulong(0)
                    user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
                    if pid.value in pids:
                        user32.ShowWindow(hwnd, 0)
                        count += 1
                return True

            user32.EnumWindows(WNDENUMPROC(_cb), 0)
            return count

        while True:
            hidden_total += _scan_once()
            if time.perf_counter() >= deadline:
                break
            time.sleep(0.15)
        return hidden_total

    def connect(self, timeout_sec: float = 8.0) -> bool:
        """確保 ADB 已連上目標模擬器並處於 device 狀態。"""
        try:
            self.run_adb(["connect", self.serial], timeout=float(timeout_sec), include_serial=False)
            state = str(self.run_adb(["get-state"], timeout=min(5.0, float(timeout_sec)))).strip()
            ok = state == "device"
            if ok:
                self._last_connect_ok_mono = time.perf_counter()
            return ok
        except Exception as exc:
            self.log.warning("ADB 連線失敗 (%s): %s", self.serial, exc)
            return False

    def ensure_emulator_running(self, wait_boot_sec: float = 80.0) -> bool:
        """若電腦重開機或逍遙模擬器尚未開啟，自動清理僵死程序、透過 memuc start 喚醒實例並靜默隱藏視窗等待就緒。"""
        if self.connect():
            return True

        idx = str(self.memu_index)
        self._cleanup_zombie_memu_if_no_headless()
        self.log.warning("偵測到模擬器實例 #%s (%s) 尚未連線，嘗試透過 memuc 自動啟動模擬器...", idx, self.serial)
        hide_thread = threading.Thread(
            target=self._hide_memu_windows_silently,
            kwargs={"duration_sec": 45.0},
            daemon=True,
        )
        hide_thread.start()
        try:
            self.run_memuc(["start", "-i", idx], timeout=35.0)
        except Exception as exc:
            self.log.warning("呼叫 memuc start -i %s 時回傳訊息：%s（繼續輪詢 ADB 連線）", idx, exc)

        deadline = time.perf_counter() + max(15.0, float(wait_boot_sec))
        while time.perf_counter() < deadline:
            time.sleep(3.0)
            self._hide_memu_windows_silently(duration_sec=0.0)
            if self.connect():
                try:
                    boot_done = str(self.run_adb(["shell", "getprop", "sys.boot_completed"], timeout=5.0)).strip()
                    if boot_done == "1":
                        self._hide_memu_windows_silently(duration_sec=2.5)
                        self.log.info("模擬器實例 #%s 已自動啟動並完成 Android 開機連線！", idx)
                        return True
                except Exception:
                    continue
        return self.connect()

    def get_display_spec(self) -> DisplaySpec:
        """讀取模擬器目前的解析度（寬x高）與 DPI。"""
        size_out = str(self.run_adb(["shell", "wm", "size"], timeout=5.0))
        dens_out = str(self.run_adb(["shell", "wm", "density"], timeout=5.0))

        # 優先取 Override size / density，否則取 Physical size / density
        size_matches = re.findall(r"(\d+)x(\d+)", size_out)
        dpi_matches = re.findall(r"density:\s*(\d+)", dens_out)
        if not size_matches or not dpi_matches:
            raise RuntimeError(f"無法解析解析度或 DPI: size={size_out!r}, density={dens_out!r}")

        w, h = int(size_matches[-1][0]), int(size_matches[-1][1])
        dpi = int(dpi_matches[-1])
        return DisplaySpec(width=w, height=h, dpi=dpi)

    def ensure_resolution(
        self,
        target_w: int = 720,
        target_h: int = 1280,
        target_dpi: int = 320,
        auto_fix: bool = True,
    ) -> Tuple[bool, DisplaySpec]:
        """檢查模擬器是否為 720x1280、DPI 320；不符且 auto_fix=True 時自動用 memuc 修正並重開。"""
        current = self.get_display_spec()
        if (current.width, current.height, current.dpi) == (target_w, target_h, target_dpi):
            self.log.info("解析度與 DPI 檢查通過：%dx%d (DPI %d)", current.width, current.height, current.dpi)
            return True, current

        self.log.warning(
            "偵測到解析度／DPI 不符：目前為 %dx%d (DPI %d)，目標為 %dx%d (DPI %d)",
            current.width,
            current.height,
            current.dpi,
            target_w,
            target_h,
            target_dpi,
        )
        if not auto_fix:
            return False, current

        idx = str(self.memu_index)
        self.log.info("正在透過 memuc 自動將實例 #%s 修正為 %dx%d (DPI %d) 並重新啟動...", idx, target_w, target_h, target_dpi)
        try:
            self.run_memuc(["setconfigex", "-i", idx, "is_customed_resolution", "1"], timeout=15.0)
            self.run_memuc(["setconfigex", "-i", idx, "resolution_width", str(target_w)], timeout=15.0)
            self.run_memuc(["setconfigex", "-i", idx, "resolution_height", str(target_h)], timeout=15.0)
            self.run_memuc(["setconfigex", "-i", idx, "vbox_dpi", str(target_dpi)], timeout=15.0)
            self.run_memuc(["reboot", "-i", idx], timeout=30.0)
        except Exception as exc:
            raise RuntimeError(
                f"自動透過 memuc 修正解析度失敗（請手動檢查模擬器設定，程式已安全停止）：{exc}"
            ) from exc

        # 等待模擬器重開機完成並重新驗證解析度
        deadline = time.perf_counter() + 75.0
        while time.perf_counter() < deadline:
            time.sleep(3.0)
            if self.connect():
                try:
                    boot_done = str(self.run_adb(["shell", "getprop", "sys.boot_completed"], timeout=5.0)).strip()
                    if boot_done == "1":
                        updated = self.get_display_spec()
                        if (updated.width, updated.height, updated.dpi) == (target_w, target_h, target_dpi):
                            self.log.info("模擬器解析度已自動修正完成：%dx%d (DPI %d)", updated.width, updated.height, updated.dpi)
                            return True, updated
                except Exception:
                    continue

        final_spec = self.get_display_spec() if self.connect() else current
        raise RuntimeError(
            f"模擬器重開後解析度仍為 {final_spec.width}x{final_spec.height} (DPI {final_spec.dpi})，"
            f"未能自動改為 {target_w}x{target_h} (DPI {target_dpi})，停止執行以避免誤點！"
        )

    def get_foreground_package(self) -> str:
        """取得目前前景視窗的 Android 套件名稱（優先走常駐快速 shell，耗時 < 20ms）。"""
        try:
            out = self.run_fast_shell("dumpsys window windows | grep -E 'mCurrentFocus|mFocusedApp'", timeout=3.5)
        except Exception:
            out = str(self.run_adb(["shell", "dumpsys", "window", "windows"], timeout=6.0))
        for pattern in (r"mCurrentFocus=Window\{[^\}]*\s+([\w\.]+)/", r"mFocusedApp=.*?\s+([\w\.]+)/"):
            m = re.search(pattern, out)
            if m:
                return m.group(1)
        return ""

    def launch_game_app(self, game_package: str = "com.gof.china") -> bool:
        """在模擬器內自動啟動《無盡冬日》（支援 monkey -> resolve-activity am start 雙重啟動保底）。"""
        try:
            self.run_adb(
                ["shell", "monkey", "-p", game_package, "-c", "android.intent.category.LAUNCHER", "1"],
                timeout=8.0,
            )
        except Exception as exc:
            self.log.warning("monkey 啟動 %s 警告：%s", game_package, exc)

        time.sleep(2.5)
        try:
            if self.get_foreground_package() == game_package:
                return True
        except Exception:
            pass

        # 第二層保底：直接查詢套件主 Activity 並以 am start 拉起
        try:
            resolved = str(
                self.run_adb(["shell", "cmd", "package", "resolve-activity", "--brief", game_package], timeout=6.0)
            ).strip()
            comp = ""
            for line in reversed(resolved.splitlines()):
                line = line.strip()
                if "/" in line and not line.startswith("priority"):
                    comp = line
                    break
            if comp:
                self.run_adb(["shell", "am", "start", "-n", comp], timeout=8.0)
                time.sleep(2.5)
        except Exception as exc:
            self.log.warning("am start 保底啟動 %s 警告：%s", game_package, exc)

        try:
            return self.get_foreground_package() == game_package
        except Exception:
            return False

    def ensure_game_running(self, game_package: str = "com.gof.china") -> bool:
        """確保逍遙模擬器在線且遊戲套件處於前景；若離線或遊戲被關閉則自動啟動模擬器與《無盡冬日》。"""
        if not self.connect():
            idx = str(self.memu_index)
            self._cleanup_zombie_memu_if_no_headless()
            self.log.warning("偵測到模擬器 #%s 離線，嘗試透過 memuc 自動啟動...", idx)
            hide_thread = threading.Thread(
                target=self._hide_memu_windows_silently,
                kwargs={"duration_sec": 18.0},
                daemon=True,
            )
            hide_thread.start()
            try:
                self.run_memuc(["start", "-i", idx], timeout=30.0)
            except Exception as exc:
                self.log.warning("memuc start 執行警告：%s", exc)
            deadline = time.perf_counter() + 45.0
            while time.perf_counter() < deadline:
                time.sleep(2.5)
                self._hide_memu_windows_silently(duration_sec=0.0)
                if self.connect():
                    break
            else:
                return False

        try:
            fg = self.get_foreground_package()
        except Exception as exc:
            self.log.warning("讀取前景套件失敗：%s", exc)
            return False

        if fg == game_package:
            return True

        self.log.warning("偵測到模擬器內《無盡冬日》未開啟（目前前景=%r），立即自動打開遊戲！", fg)
        return self.launch_game_app(game_package)

    def _force_restart_broken_display_emulator(self) -> bool:
        """v6.32 模擬器 SurfaceFlinger／0 位元組畫面管線自救：清理異常 MEmu 並背景靜默重開。"""
        now_m = time.perf_counter()
        if (now_m - self._last_display_recover_mono) < 120.0:
            return False
        self._last_display_recover_mono = now_m
        self.log.warning(
            "[v6.32 模擬器畫面管線自救] 連續 %d 次 screencap 回傳空影格（SurfaceFlinger 異常），立即清理並背景靜默重啟模擬器 #%s！",
            self._empty_screencap_streak,
            self.memu_index,
        )
        if os.name == "nt":
            try:
                subprocess.run(
                    [
                        "taskkill.exe",
                        "/F",
                        "/IM",
                        "MEmuHeadless.exe",
                        "/IM",
                        "MEmu.exe",
                        "/IM",
                        "MEmuSVC.exe",
                        "/IM",
                        "MEmuConsole.exe",
                        "/IM",
                        "memuc.exe",
                    ],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    creationflags=CREATE_NO_WINDOW,
                    timeout=8.0,
                    check=False,
                )
            except Exception:
                pass
            time.sleep(2.5)
        ok = self.ensure_emulator_running(wait_boot_sec=75.0)
        if ok:
            self._empty_screencap_streak = 0
        return ok

    def screencap_bgr(self) -> np.ndarray:
        """串流斷線時的備援截圖（adb exec-out screencap -p，v6.32 防空緩衝崩潰＋連續 3 次 0 位元組自動重啟異常模擬器）。"""
        png_bytes = self.run_adb(["exec-out", "screencap", "-p"], timeout=8.0, binary=True)
        assert isinstance(png_bytes, bytes)
        img = None
        if len(png_bytes) >= 128:
            arr = np.frombuffer(png_bytes, dtype=np.uint8)
            img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None or img.size == 0:
            self._empty_screencap_streak += 1
            if self._empty_screencap_streak >= 3 and self._force_restart_broken_display_emulator():
                png_retry = self.run_adb(["exec-out", "screencap", "-p"], timeout=8.0, binary=True)
                assert isinstance(png_retry, bytes)
                if len(png_retry) >= 128:
                    img_retry = cv2.imdecode(np.frombuffer(png_retry, dtype=np.uint8), cv2.IMREAD_COLOR)
                    if img_retry is not None and img_retry.size > 0:
                        self._empty_screencap_streak = 0
                        return img_retry
            raise RuntimeError(f"adb exec-out screencap 解碼失敗或畫面為空 (bytes={len(png_bytes)}, streak={self._empty_screencap_streak})")
        self._empty_screencap_streak = 0
        return img

    def apply_human_delay(self) -> float:
        """獨立施加擬人化隨機延遲（0.3–1.2 秒），與操作等待時間分開計算。"""
        delay = random.uniform(self.delay_min_sec, self.delay_max_sec)
        time.sleep(delay)
        return delay

    def tap(
        self,
        x: int,
        y: int,
        humanize_offset: bool = True,
        humanize_delay: bool = True,
        bounds: Optional[Tuple[int, int]] = None,
    ) -> Tuple[int, int]:
        """送出點擊（優先走 scrcpy v2.7 Control Socket < 25ms，未就緒自動降級常駐 ADB shell）。"""
        tx, ty = int(x), int(y)
        if humanize_offset and self.offset_px > 0:
            tx += random.randint(-self.offset_px, self.offset_px)
            ty += random.randint(-self.offset_px, self.offset_px)
        if bounds is not None:
            w, h = bounds
            tx = max(0, min(w - 1, tx))
            ty = max(0, min(h - 1, ty))
        else:
            w, h = (720, 1280)

        self._bot_input_until_mono = time.perf_counter() + 1.0
        used_fast = False
        ctrl = self._fast_input
        if ctrl is not None and hasattr(ctrl, "inject_tap"):
            try:
                used_fast = bool(ctrl.inject_tap(tx, ty, width=w, height=h))
            except Exception:
                used_fast = False
        if used_fast:
            self.fast_input_hits += 1
            self._bot_input_until_mono = time.perf_counter() + 0.35
        else:
            self.shell_input_fallbacks += 1
            self.run_fast_shell(f"input tap {tx} {ty}", timeout=5.0)
            self._bot_input_until_mono = time.perf_counter() + 0.8
        if humanize_delay:
            self.apply_human_delay()
        return tx, ty

    def swipe(
        self,
        x1: int,
        y1: int,
        x2: int,
        y2: int,
        duration_ms: int = 300,
        humanize_offset: bool = True,
        humanize_delay: bool = True,
    ) -> None:
        """送出滑動手勢（v6.7 實測修正：統一走常駐 adb shell `input swipe`，由 Android 核心時鐘平滑插值）。

        實機統計（3.8 小時 369 次滑動）：scrcpy Control Socket 滑動因 Windows time.sleep(18ms) 排程抖動，
        導致 left_sidebar 成功率僅 55.5%（114 次未移動 1 像素）；改走常駐 fast_shell 管線免重開進程（額外延遲 < 12ms）
        即可由 Android InputDispatcher 穩定送出連續 MotionEvent，維持 tap 走 scrcpy 極速通道、swipe/back 走同步穩健通道！
        """
        sx1, sy1, sx2, sy2 = int(x1), int(y1), int(x2), int(y2)
        if humanize_offset and self.offset_px > 0:
            sx1 += random.randint(-self.offset_px, self.offset_px)
            sy1 += random.randint(-self.offset_px, self.offset_px)
            sx2 += random.randint(-self.offset_px, self.offset_px)
            sy2 += random.randint(-self.offset_px, self.offset_px)

        self._bot_input_until_mono = time.perf_counter() + (duration_ms / 1000.0) + 1.2
        self.run_fast_shell(f"input swipe {sx1} {sy1} {sx2} {sy2} {int(duration_ms)}", timeout=6.0)
        self._bot_input_until_mono = time.perf_counter() + 0.55
        if humanize_delay:
            self.apply_human_delay()

    def back(self, humanize_delay: bool = True) -> None:
        """按下 Android 返回鍵（KEYCODE_BACK = 4）。

        實機壓測發現：scrcpy Control Socket 的 INJECT_KEYCODE 採 Android 非同步注入（MODE_ASYNC），
        在 Unity 30fps 切頁負載下容易排隊延遲或雙重觸發，導致返回穿透回主城並頻繁彈出「確認退出遊戲」。
        因此 tap/swipe 維持 scrcpy 極速通道（~26ms），而 back() 統一走常駐 adb shell 同步執行
        `input keyevent 4`（免重開 adb.exe 程序，等待 Android InputDispatcher 處理完畢才回傳，零堆積）。
        """
        self._bot_input_until_mono = time.perf_counter() + 0.8
        self.run_fast_shell("input keyevent 4", timeout=5.0)
        self._bot_input_until_mono = time.perf_counter() + 0.45
        if humanize_delay:
            self.apply_human_delay()
