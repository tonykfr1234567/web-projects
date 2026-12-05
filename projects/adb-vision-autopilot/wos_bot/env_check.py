"""第 1 階段環境檢查工具：驗證 Python 3.11、套件、ADB/memuc、模擬器解析度與 scrcpy 視訊串流。"""

from __future__ import annotations

import argparse
import json
import platform
import sys
from pathlib import Path
from typing import Any

import av
import cv2
import numpy as np

from .adb_client import AdbClient
from .capture import ScrcpyFrameStream
from .config_loader import PROJECT_ROOT, load_config
from .logging_utils import save_task_screenshot, setup_logger


def run_environment_check(
    instance_name: str = "instance_0",
    keep_current_resolution: bool = False,
) -> dict[str, Any]:
    """執行完整環境檢查並回傳結構化報告。"""
    cfg = load_config()
    log = setup_logger(instance_name)

    py_ver = platform.python_version()
    py_ok = sys.version_info[:2] == (3, 11)

    emu_cfg = cfg["emulator"]
    adb_path = Path(emu_cfg["adb_path"])
    memuc_path = Path(emu_cfg["memuc_path"])
    server_jar = PROJECT_ROOT / cfg["stream"]["server_jar"]

    inst = next((x for x in cfg["instances"] if x["name"] == instance_name), cfg["instances"][0])
    adb = AdbClient(
        adb_path=adb_path,
        memuc_path=memuc_path,
        serial=inst["adb_serial"],
        memu_index=inst["memu_index"],
        offset_px=cfg["humanize"]["offset_px"],
        delay_min_sec=cfg["humanize"]["delay_min_sec"],
        delay_max_sec=cfg["humanize"]["delay_max_sec"],
        logger=log,
    )

    report: dict[str, Any] = {
        "python_version": py_ver,
        "python_311_ok": py_ok,
        "opencv_version": cv2.__version__,
        "pyav_version": av.__version__,
        "numpy_version": np.__version__,
        "resolved_adb_path": adb.adb_path,
        "resolved_memuc_path": adb.memuc_path,
        "adb_exists": Path(adb.adb_path).exists(),
        "memuc_exists": Path(adb.memuc_path).exists(),
        "scrcpy_jar_exists": server_jar.exists(),
        "instance": inst["name"],
        "adb_serial": inst["adb_serial"],
        "adb_connected": False,
        "display": None,
        "resolution_matches_720x1280_dpi320": False,
        "resolution_mode": "keep_current_session" if keep_current_resolution else "auto_fix",
        "foreground_package": "",
        "scrcpy_stream_ok": False,
        "frame_shape": None,
        "sample_screenshot": None,
    }

    if not adb.connect():
        log.error("環境檢查失敗：無法連上模擬器 %s", inst["adb_serial"])
        return report

    report["adb_connected"] = True
    target_res = emu_cfg["target_resolution"]
    auto_fix = bool(target_res.get("auto_fix_on_start", True)) and not keep_current_resolution

    res_ok, spec = adb.ensure_resolution(
        target_w=int(target_res["width"]),
        target_h=int(target_res["height"]),
        target_dpi=int(target_res["dpi"]),
        auto_fix=auto_fix,
    )
    report["display"] = {"width": spec.width, "height": spec.height, "dpi": spec.dpi}
    report["resolution_matches_720x1280_dpi320"] = res_ok
    report["foreground_package"] = adb.get_foreground_package()

    stream_cfg = cfg["stream"]
    stream = ScrcpyFrameStream(
        adb=adb,
        server_jar=server_jar,
        server_version=str(stream_cfg["server_version"]),
        local_port=int(inst["scrcpy_local_port"]),
        max_fps=int(stream_cfg["max_fps"]),
        bit_rate=int(stream_cfg["bit_rate"]),
        repeat_previous_frame_ms=int(stream_cfg["repeat_previous_frame_ms"]),
        stale_timeout_ms=int(stream_cfg["stale_timeout_ms"]),
        logger=log,
    )
    try:
        started = stream.start(wait_first_frame_sec=8.0)
        snap = stream.get_latest_snapshot(copy=True)
        report["scrcpy_stream_ok"] = bool(started and snap.source == "scrcpy")
        report["frame_shape"] = list(snap.frame.shape)
        shot_path = save_task_screenshot(
            snap.frame,
            task_name="stage1_env_check",
            success=report["scrcpy_stream_ok"],
            instance_name=inst["name"],
        )
        report["sample_screenshot"] = str(shot_path) if shot_path else None
        log.info("第 1 階段環境檢查完成：%s", json.dumps(report, ensure_ascii=False))
    finally:
        stream.stop()
        adb.close()

    return report


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="《無盡冬日》第 1 階段環境與串流檢查")
    parser.add_argument("--instance", default="instance_0", help="模擬器實例名稱")
    parser.add_argument(
        "--keep-resolution",
        action="store_true",
        help="僅檢查並回報目前解析度，不重開模擬器（保護進行中的掛機階段）",
    )
    args = parser.parse_args()
    result = run_environment_check(
        instance_name=args.instance,
        keep_current_resolution=args.keep_resolution,
    )
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
