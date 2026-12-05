"""純 Python 免網路離線安裝包建置腳本（避開 PowerShell Add-Type / -WindowStyle Hidden 防毒誤判）。

產出：
1. dist/WhiteoutSurvivalAutopilot/             -> 免 Python／免網路離線可攜式資料夾（含 ADB、scrcpy、PaddleOCR 離線模型、77 組模板）
2. dist/WhiteoutSurvivalAutopilot_Portable.zip -> 單一離線壓縮安裝包（解壓縮即用）
"""

from __future__ import annotations

import importlib.metadata as meta
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent
CREATE_NO_WINDOW = 0x08000000 if os.name == "nt" else 0


def copy_tree_clean(src: Path, dst: Path) -> None:
    if not src.exists():
        return
    shutil.copytree(src, dst, dirs_exist_ok=True)


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        if s is not None and hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")

    os.chdir(PROJECT_ROOT)
    venv_pyi = PROJECT_ROOT / ".venv" / "Scripts" / "pyinstaller.exe"
    if not venv_pyi.exists():
        print(f"找不到 PyInstaller：{venv_pyi}", file=sys.stderr)
        return 1

    dist_root = PROJECT_ROOT / "dist"
    stage_dist = Path(tempfile.gettempdir()) / "wos_offline_dist"
    build_work = PROJECT_ROOT / "build" / "pyinstaller"
    bundle_dir = dist_root / "WhiteoutSurvivalAutopilot"
    zip_path = dist_root / "WhiteoutSurvivalAutopilot_Portable.zip"

    if "--skip-compile" not in sys.argv and stage_dist.exists():
        shutil.rmtree(stage_dist, ignore_errors=True)
    stage_dist.mkdir(parents=True, exist_ok=True)
    dist_root.mkdir(parents=True, exist_ok=True)
    build_work.mkdir(parents=True, exist_ok=True)

    meta_lines: list[str] = []
    for pkg in ("paddleocr", "imagesize", "pyclipper", "shapely", "rapidfuzz", "albumentations", "albucore"):
        try:
            meta.distribution(pkg)
            meta_lines.append(f"datas += copy_metadata({pkg!r})")
        except Exception:
            pass

    cli_fwd = (PROJECT_ROOT / "wos_cli.py").as_posix()
    root_fwd = PROJECT_ROOT.as_posix()
    spec_path = build_work / "wos_autopilot.spec"

    spec_code = f"""# -*- mode: python ; coding: utf-8 -*-
import os
import sys
sys.setrecursionlimit(25000)
os.environ.setdefault("KMP_DUPLICATE_LIB_OK", "TRUE")

# 修正專案路徑含方括號 [Demo_Workspace] 時 PyInstaller glob.glob 找不到 hook-*.py 的問題
import PyInstaller.depend.imphook as _imphook
def _bracket_safe_cache_hook_dirs(self, hook_dirs):
    for hook_dir, default_priority in hook_dirs:
        hook_dir = os.path.abspath(hook_dir)
        if not os.path.isdir(hook_dir):
            continue
        for fn in os.listdir(hook_dir):
            if fn.startswith("hook-") and fn.endswith(".py"):
                hook_filename = os.path.join(hook_dir, fn)
                module_name = fn[5:-3]
                module_hook = _imphook.ModuleHook(
                    module_graph=self.module_graph,
                    module_name=module_name,
                    hook_filename=hook_filename,
                    hook_module_name_prefix=self._hook_module_name_prefix,
                    default_priority=default_priority,
                )
                self.setdefault(module_name, []).append(module_hook)
    for module_name in list(self.keys()):
        hooks = self[module_name]
        self[module_name] = hooks[0] if len(hooks) == 1 else sorted(hooks, key=lambda h: h.priority, reverse=True)[0]
_imphook.ModuleHookCache._cache_hook_dirs = _bracket_safe_cache_hook_dirs

import PyInstaller.building.build_main as _bm
_orig_fbd = _bm.find_binary_dependencies
def _safe_fbd(binaries, import_packages, symlink_suppression):
    top_pkgs = list(dict.fromkeys(
        p.split(".")[0] for p in import_packages
        if p and not p.startswith("_") and p.split(".")[0] not in ("matplotlib", "tkinter")
    ))
    return _orig_fbd(binaries, top_pkgs, symlink_suppression)
_bm.find_binary_dependencies = _safe_fbd

from PyInstaller.utils.hooks import (
    collect_all,
    collect_data_files,
    collect_dynamic_libs,
    collect_submodules,
    copy_metadata,
)

datas = []
binaries = []
hiddenimports = ["run_bot", "benchmark", "template_tool", "graph_view", "export_graph", "import_graph", "launch_control", "guardian_30s", "rapidfuzz"]

datas += collect_data_files("paddle")
datas += collect_data_files("paddleocr", include_py_files=True)
{os.linesep.join(meta_lines)}
binaries += collect_dynamic_libs("paddle")
hiddenimports += collect_submodules("wos_bot")
tmp_ret = collect_all("paddleocr")
datas += tmp_ret[0]
binaries += tmp_ret[1]
hiddenimports += tmp_ret[2]

a = Analysis(
    [{cli_fwd!r}],
    pathex=[{root_fwd!r}],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={{}},
    runtime_hooks=[],
    excludes=["matplotlib", "tkinter", "_tkinter"],
    noarchive=False,
    optimize=0,
    module_collection_mode={{
        "paddle": "pyz+py",
        "paddleocr": "pyz+py",
        "cv2": "pyz+py",
        "Cython": "py",
    }},
)
pyz = PYZ(a.pure)

exe_cli = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="wos_autopilot",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=True,
)
exe_bg = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="wos_autopilot_bg",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=False,
)
coll = COLLECT(
    exe_cli,
    exe_bg,
    a.binaries,
    a.datas,
    strip=False,
    upx=False,
    upx_exclude=[],
    name="WhiteoutSurvivalAutopilot",
)
"""
    spec_path.write_text(spec_code, encoding="utf-8")

    if "--skip-compile" not in sys.argv:
        print("[1/4] 執行 PyInstaller 編譯離線主程式 (wos_autopilot.exe + 無視窗背景版 wos_autopilot_bg.exe)...")
        pyi_cmd = [str(venv_pyi), "--noconfirm"]
        if "--clean" in sys.argv:
            pyi_cmd.append("--clean")
        pyi_cmd.extend(["--distpath", str(stage_dist), "--workpath", str(build_work), str(spec_path)])
        rc = subprocess.call(pyi_cmd, creationflags=CREATE_NO_WINDOW)
        if rc != 0:
            return rc

    # 由系統純英文暫存目錄平滑覆蓋同步至 dist/WhiteoutSurvivalAutopilot，避開 Dropbox 即時同步檔案鎖 (WinError 32)
    bundle_dir.mkdir(parents=True, exist_ok=True)
    if (stage_dist / "WhiteoutSurvivalAutopilot").exists():
        copy_tree_clean(stage_dist / "WhiteoutSurvivalAutopilot", bundle_dir)

    print("[2/4] 封裝 ADB、scrcpy-server、PaddleOCR 離線模型與 105 組模板小圖...")
    vendor_adb = bundle_dir / "vendor" / "adb"
    vendor_adb.mkdir(parents=True, exist_ok=True)
    memu_dir = Path(r"D:\Program Files\Microvirt\MEmu")
    for fn in ("adb.exe", "AdbWinApi.dll", "AdbWinUsbApi.dll"):
        src = memu_dir / fn
        if src.exists():
            shutil.copy2(src, vendor_adb / fn)

    copy_tree_clean(PROJECT_ROOT / "vendor" / "scrcpy", bundle_dir / "vendor" / "scrcpy")
    user_paddle_whl = Path.home() / ".paddleocr" / "whl"
    copy_tree_clean(user_paddle_whl, bundle_dir / "vendor" / "paddleocr_models" / "whl")

    for cfg_name in (
        "config.yaml",
        "config.example.yaml",
        "templates.yaml",
        "blacklist.yaml",
        "strategy.md",
        "README.md",
        "sync_logs_rclone.ps1",
        "SYNC_LOGS.bat",
    ):
        src_cfg = PROJECT_ROOT / cfg_name
        if src_cfg.exists():
            shutil.copy2(src_cfg, bundle_dir / cfg_name)

    for sub in ("templates", "screen_graph", "docs"):
        copy_tree_clean(PROJECT_ROOT / sub, bundle_dir / sub)
    (bundle_dir / "logs").mkdir(parents=True, exist_ok=True)

    start_bat = (
        '@echo off\r\nchcp 65001 >nul\r\ncd /d "%~dp0"\r\n'
        'start "" "%~dp0wos_autopilot_bg.exe" --tool launch_control --start %*\r\nexit /b 0\r\n'
    )
    stop_bat = (
        '@echo off\r\nchcp 65001 >nul\r\ncd /d "%~dp0"\r\n'
        'start "" "%~dp0wos_autopilot_bg.exe" --tool launch_control --stop %*\r\nexit /b 0\r\n'
    )
    for bname in ("START_PY_BOT.bat", "一鍵啟動自動繼續遊戲.bat"):
        (bundle_dir / bname).write_text(start_bat, encoding="utf-8")
    for bname in ("STOP_PY_BOT.bat", "一鍵停止自動遊戲.bat"):
        (bundle_dir / bname).write_text(stop_bat, encoding="utf-8")
    (bundle_dir / "INSTALL_OFFLINE.bat").write_text(
        '@echo off\r\nchcp 65001 >nul\r\ncd /d "%~dp0"\r\n'
        'if not exist "config.local.yaml" copy /y "config.example.yaml" "config.local.yaml" >nul\r\n'
        '"%~dp0wos_autopilot.exe" --self-test\r\npause\r\n',
        encoding="utf-8",
    )
    (bundle_dir / "INSTALL.bat").write_text(
        '@echo off\r\nchcp 65001 >nul\r\ncd /d "%~dp0"\r\n'
        'if not exist "config.local.yaml" copy /y "config.example.yaml" "config.local.yaml" >nul\r\n'
        '"%~dp0wos_autopilot.exe" --self-test\r\n'
        'start "" "%~dp0wos_autopilot_bg.exe" --tool launch_control --start\r\n'
        'pause\r\n',
        encoding="utf-8",
    )
    for bat_name, tool_arg in (
        ("CAPTURE_TEMPLATE.bat", "template_tool"),
        ("VIEW_GRAPH.bat", "graph_view"),
        ("BENCHMARK.bat", "benchmark"),
    ):
        (bundle_dir / bat_name).write_text(
            f'@echo off\r\nchcp 65001 >nul\r\ncd /d "%~dp0"\r\n"%~dp0wos_autopilot.exe" --tool {tool_arg} %*\r\n',
            encoding="utf-8",
        )
    (bundle_dir / "SYNTHESIZE_DAILY_SKILL.bat").write_text(
        '@echo off\r\nchcp 65001 >nul\r\ncd /d "%~dp0"\r\n"%~dp0wos_autopilot.exe" --synthesize-skill %*\r\npause\r\n',
        encoding="utf-8",
    )
    (bundle_dir / "DAILY_RESEARCH_BENCH.bat").write_text(
        '@echo off\r\nchcp 65001 >nul\r\ncd /d "%~dp0"\r\n"%~dp0wos_autopilot.exe" --daily-research-bench %*\r\npause\r\n',
        encoding="utf-8",
    )

    print("[3/4] 執行離線執行檔完整性自檢 (wos_autopilot.exe --self-test)...")
    rc_test = subprocess.call([str(bundle_dir / "wos_autopilot.exe"), "--self-test"], creationflags=CREATE_NO_WINDOW)
    if rc_test != 0:
        return rc_test

    print("[4/4] 壓縮單一離線安裝包 (WhiteoutSurvivalAutopilot_Portable.zip)...")
    stage_zip = stage_dist / "WhiteoutSurvivalAutopilot_Portable.zip"
    if stage_zip.exists():
        stage_zip.unlink()
    with zipfile.ZipFile(stage_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=1) as zf:
        for file_path in bundle_dir.rglob("*"):
            if file_path.is_file():
                zf.write(file_path, file_path.relative_to(dist_root))
    shutil.copy2(stage_zip, zip_path)
    shutil.rmtree(stage_dist, ignore_errors=True)

    print(f"打包完成：\n  1. {bundle_dir}\n  2. {zip_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
