"""第 1 階段效能實測腳本（benchmark.py）。

實測項目（對應【二、速度規格】第 5、6 點）：
1. scrcpy 無視窗串流建連耗時、持續接收幀率（FPS）與影格新鮮度（毫秒）
2. 單次「取最新影格」耗時
3. 單次「取最新影格 ＋ 多個 ROI 區域裁切 ＋ OpenCV 模板比對」耗時（目標 < 100 毫秒）
4. 單步完整操作「取最新影格 ＋ ROI 辨識 ＋ ADB 控制指令送達 ＋ 輪詢最新影格完成確認」（不含擬人化延遲，目標 < 0.3 秒 = 300 毫秒）
5. 對照組：傳統 adb exec-out screencap 單張截圖耗時，以及 >500ms 串流卡住時自動切換備援與重連驗證

注意：預設使用安全無副作用指令（KEYCODE_UNKNOWN = 0）量測真實 ADB input 往返與影格輪詢，絕不誤點目前掛機中的帳號畫面。
"""

from __future__ import annotations

import argparse
import json
import statistics
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any

import cv2
import numpy as np

from wos_bot.adb_client import AdbClient
from wos_bot.capture import ScrcpyFrameStream
from wos_bot.config_loader import PROJECT_ROOT, load_config
from wos_bot.logging_utils import save_task_screenshot, setup_logger


def _percentile(values: list[float], pct: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = min(len(ordered) - 1, max(0, int(round((pct / 100.0) * (len(ordered) - 1)))))
    return ordered[idx]


def _stats_ms(samples_ms: list[float]) -> dict[str, float]:
    return {
        "avg_ms": round(statistics.mean(samples_ms), 2),
        "p50_ms": round(statistics.median(samples_ms), 2),
        "p95_ms": round(_percentile(samples_ms, 95), 2),
        "max_ms": round(max(samples_ms), 2),
        "min_ms": round(min(samples_ms), 2),
    }


def run_benchmark(
    instance_name: str = "instance_0",
    keep_resolution: bool = True,
    recog_rounds: int = 200,
    step_rounds: int = 25,
) -> dict[str, Any]:
    cfg = load_config()
    log = setup_logger("benchmark")

    emu_cfg = cfg["emulator"]
    inst = next((x for x in cfg["instances"] if x["name"] == instance_name), cfg["instances"][0])
    adb = AdbClient(
        adb_path=emu_cfg["adb_path"],
        memuc_path=emu_cfg["memuc_path"],
        serial=inst["adb_serial"],
        memu_index=inst["memu_index"],
        offset_px=cfg["humanize"]["offset_px"],
        delay_min_sec=cfg["humanize"]["delay_min_sec"],
        delay_max_sec=cfg["humanize"]["delay_max_sec"],
        logger=log,
    )
    if not adb.connect():
        raise RuntimeError(f"無法連線至模擬器 {inst['adb_serial']}")

    target_res = emu_cfg["target_resolution"]
    res_ok, display = adb.ensure_resolution(
        target_w=int(target_res["width"]),
        target_h=int(target_res["height"]),
        target_dpi=int(target_res["dpi"]),
        auto_fix=(not keep_resolution) and bool(target_res.get("auto_fix_on_start", True)),
    )

    # 1. 量測傳統 adb exec-out screencap 備援耗時（5 次平均）
    adb_cap_samples: list[float] = []
    for _ in range(5):
        t0 = time.perf_counter()
        _ = adb.screencap_bgr()
        adb_cap_samples.append((time.perf_counter() - t0) * 1000.0)

    # 2. 啟動 scrcpy 視訊與控制串流並量測建連耗時與穩定 FPS
    stream_cfg = cfg["stream"]
    stream = ScrcpyFrameStream(
        adb=adb,
        server_jar=PROJECT_ROOT / stream_cfg["server_jar"],
        server_version=str(stream_cfg["server_version"]),
        local_port=int(inst["scrcpy_local_port"]),
        max_fps=int(stream_cfg["max_fps"]),
        bit_rate=int(stream_cfg["bit_rate"]),
        repeat_previous_frame_ms=int(stream_cfg["repeat_previous_frame_ms"]),
        stale_timeout_ms=int(stream_cfg["stale_timeout_ms"]),
        enable_control=bool(stream_cfg.get("enable_control", True)),
        display_size=(display.width, display.height),
        logger=log,
    )
    adb.attach_fast_input(stream)

    try:
        t_start = time.perf_counter()
        ok = stream.start(wait_first_frame_sec=8.0)
        startup_ms = (time.perf_counter() - t_start) * 1000.0
        if not ok:
            raise RuntimeError("scrcpy 視訊串流啟動失敗，未能收到首張影格")

        # 預熱常駐 adb shell 並觀察 2.0 秒計算真實接收 FPS 與新鮮度
        adb.run_fast_shell("echo ready")
        snap_a = stream.get_latest_snapshot(copy=True)
        freshness_samples: list[float] = []
        t_fps0 = time.perf_counter()
        for _ in range(40):
            time.sleep(0.05)
            freshness_samples.append(stream.get_latest_snapshot(copy=False).age_ms)
        snap_b = stream.get_latest_snapshot(copy=False)
        elapsed_fps = time.perf_counter() - t_fps0
        measured_fps = round((snap_b.seq - snap_a.seq) / elapsed_fps, 1)

        # 建立真實測試模板與對應 ROI（優先取當前畫面的 3 個特徵區塊：底部導覽列、右上資源列、右下功能按鈕區）
        h, w = snap_a.frame.shape[:2]
        rois_and_templates: list[tuple[tuple[int, int, int, int], np.ndarray]] = [
            # (roi_x, roi_y, roi_w, roi_h), template_bgr (在 ROI 內裁切 80x60 特徵小圖)
            ((0, h - 180, w, 180), snap_a.frame[h - 140 : h - 80, 40:120].copy()),
            ((w - 260, 0, 260, 140), snap_a.frame[20:70, w - 180 : w - 90].copy()),
            ((w - 220, h - 320, 220, 260), snap_a.frame[h - 240 : h - 180, w - 140 : w - 60].copy()),
        ]

        # 3. 實測單次「取最新影格」與「取影格 ＋ 3 個 ROI 區域模板比對」耗時（200 次）
        grab_only_ms: list[float] = []
        grab_and_recog_ms: list[float] = []
        last_scores: list[float] = []

        for _ in range(recog_rounds):
            t0 = time.perf_counter()
            frame = stream.get_latest_frame(copy=False)
            t1 = time.perf_counter()
            scores = []
            for (rx, ry, rw, rh), tpl in rois_and_templates:
                roi_img = frame[ry : ry + rh, rx : rx + rw]
                res = cv2.matchTemplate(roi_img, tpl, cv2.TM_CCOEFF_NORMED)
                _, max_val, _, _ = cv2.minMaxLoc(res)
                scores.append(float(max_val))
            t2 = time.perf_counter()
            grab_only_ms.append((t1 - t0) * 1000.0)
            grab_and_recog_ms.append((t2 - t0) * 1000.0)
            last_scores = scores

        # 4. 實測「單步完整操作（不含擬人化延遲）」：
        #    取最新影格 -> ROI 畫面與按鈕辨識 -> 常駐 ADB 送出 input 控制指令 -> 輪詢等到下一張新影格並完成 ROI 驗證
        single_step_ms: list[float] = []
        adb_input_part_ms: list[float] = []
        poll_new_frame_part_ms: list[float] = []

        for _ in range(step_rounds):
            t_step0 = time.perf_counter()
            before_snap = stream.get_latest_snapshot(copy=False)

            # (a) ROI 辨識
            for (rx, ry, rw, rh), tpl in rois_and_templates:
                roi_img = before_snap.frame[ry : ry + rh, rx : rx + rw]
                cv2.matchTemplate(roi_img, tpl, cv2.TM_CCOEFF_NORMED)

            # (b) 高速觸控／按鍵注入（優先走 scrcpy v2.7 Control Socket KEYCODE_UNKNOWN=0，未就緒退回常駐 shell）
            t_adb0 = time.perf_counter()
            if stream.is_control_ready():
                if not stream.inject_keycode(0):
                    adb.run_fast_shell("input keyevent 0", timeout=5.0)
            else:
                adb.run_fast_shell("input keyevent 0", timeout=5.0)
            t_adb1 = time.perf_counter()

            # (c) 輪詢最新影格直到新的一張影格到達並完成狀態確認（不固定 sleep）
            target_seq = stream.get_latest_snapshot(copy=False).seq + 1
            deadline = time.perf_counter() + 1.0
            while time.perf_counter() < deadline:
                after_snap = stream.get_latest_snapshot(copy=False)
                if after_snap.seq >= target_seq:
                    rx, ry, rw, rh = rois_and_templates[0][0]
                    _ = cv2.matchTemplate(
                        after_snap.frame[ry : ry + rh, rx : rx + rw],
                        rois_and_templates[0][1],
                        cv2.TM_CCOEFF_NORMED,
                    )
                    break
                time.sleep(0.004)
            t_step1 = time.perf_counter()

            adb_input_part_ms.append((t_adb1 - t_adb0) * 1000.0)
            poll_new_frame_part_ms.append((t_step1 - t_adb1) * 1000.0)
            single_step_ms.append((t_step1 - t_step0) * 1000.0)

        # 4b. 對照組：量測傳統常駐 adb shell input keyevent 0 往返耗時（5 次平均）
        legacy_shell_input_ms: list[float] = []
        for _ in range(5):
            t_sh0 = time.perf_counter()
            adb.run_fast_shell("input keyevent 0", timeout=5.0)
            legacy_shell_input_ms.append((time.perf_counter() - t_sh0) * 1000.0)

        # 5. 驗證「超過 stale_timeout 未更新自動切換備援並重連 scrcpy」機制
        with stream._lock:
            stream._latest_ts_mono = time.perf_counter() - (stream.stale_timeout_sec + 0.15)
        fallback_snap = stream.get_latest_snapshot(copy=False)
        fallback_triggered = fallback_snap.source == "adb_fallback"
        # 等待 1.5 秒確認 scrcpy 自動重連恢復為 'scrcpy'
        recovered = False
        t_rec = time.perf_counter() + 4.0
        while time.perf_counter() < t_rec:
            time.sleep(0.15)
            if stream.get_latest_snapshot(copy=False).source == "scrcpy":
                recovered = True
                break

        shot_path = save_task_screenshot(
            snap_a.frame,
            task_name="stage1_benchmark",
            success=True,
            instance_name=inst["name"],
        )

        recog_stat = _stats_ms(grab_and_recog_ms)
        step_stat = _stats_ms(single_step_ms)

        summary: dict[str, Any] = {
            "measured_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "instance": inst["name"],
            "adb_serial": inst["adb_serial"],
            "display": {"width": display.width, "height": display.height, "dpi": display.dpi},
            "resolution_is_target_720x1280": res_ok,
            "scrcpy_startup_ms": round(startup_ms, 1),
            "scrcpy_fps": measured_fps,
            "frame_freshness_ms": _stats_ms(freshness_samples),
            "grab_latest_frame_ms": _stats_ms(grab_only_ms),
            "grab_plus_roi_recognition_ms": recog_stat,
            "target_grab_plus_recog_under_100ms_pass": recog_stat["p95_ms"] < 100.0,
            "scrcpy_control_socket_ready": stream.is_control_ready(),
            "single_step_no_human_delay_ms": step_stat,
            "single_step_breakdown_avg_ms": {
                "fast_input_ms": round(statistics.mean(adb_input_part_ms), 2),
                "adb_fast_input_ms": round(statistics.mean(adb_input_part_ms), 2),
                "legacy_shell_input_ms": round(statistics.mean(legacy_shell_input_ms), 2),
                "wait_next_frame_and_verify_ms": round(statistics.mean(poll_new_frame_part_ms), 2),
            },
            "target_single_step_under_300ms_pass": step_stat["avg_ms"] < 300.0,
            "adb_screencap_fallback_ms": _stats_ms(adb_cap_samples),
            "speedup_vs_adb_screencap_x": round(
                statistics.mean(adb_cap_samples) / max(0.01, recog_stat["avg_ms"]), 1
            ),
            "stale_500ms_fallback_and_reconnect_verified": bool(fallback_triggered and recovered),
            "roi_template_match_scores": [round(s, 4) for s in last_scores],
            "screenshot_path": str(shot_path) if shot_path else None,
        }

        out_json = PROJECT_ROOT / "logs" / "benchmark_latest.json"
        out_json.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        log.info("Benchmark 實測完成：%s", json.dumps(summary, ensure_ascii=False))
        return summary
    finally:
        stream.stop()
        adb.close()


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="《無盡冬日》scrcpy 串流與單步操作效能實測")
    parser.add_argument("--instance", default="instance_0", help="模擬器實例名稱")
    parser.add_argument(
        "--enforce-resolution",
        action="store_true",
        help="若指定則在測速前強制改為 720x1280 並重開模擬器（預設保留現有解析度不打斷掛機）",
    )
    args = parser.parse_args()
    res = run_benchmark(instance_name=args.instance, keep_resolution=not args.enforce_resolution)
    print(json.dumps(res, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
