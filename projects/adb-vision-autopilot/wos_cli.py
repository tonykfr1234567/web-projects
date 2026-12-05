"""《無盡冬日》PyInstaller 單一可執行檔整合入口（wos_autopilot.exe）。

支援子工具模式，讓免安裝離線包在沒有 Python 與網路的新電腦上也能執行全部功能：
  wos_autopilot.exe                         -> 常駐啟動自動駕駛排程（等同 run_bot.py）
  wos_autopilot.exe --once                  -> 單輪執行啟用任務
  wos_autopilot.exe --tool template_tool    -> 開啟 ROI 模板框選工具
  wos_autopilot.exe --tool graph_view       -> 產生畫面流程圖互動式 HTML 報表
  wos_autopilot.exe --tool benchmark        -> 執行 scrcpy + OpenCV 效能實測
  wos_autopilot.exe --tool export_graph     -> 匯出畫面流程圖 JSON
  wos_autopilot.exe --tool import_graph     -> 匯入並合併畫面流程圖 JSON
  wos_autopilot.exe --daily-research-bench  -> 執行每日 GitHub 視覺新技術檢索＋離線實證驗證測試
  wos_autopilot.exe --synthesize-skill      -> 蒸餾每日最佳路徑與驗證成果至本機 Skill 與雲端硬碟
  wos_autopilot.exe --self-test             -> 執行離線打包完整性自檢（不需接模擬器、不需網路）
"""

from __future__ import annotations

import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

# 抑制 Paddle C++ 日誌與 OpenMP 衝突警告
os.environ.setdefault("GLOG_minloglevel", "2")
os.environ.setdefault("FLAGS_allocator_strategy", "auto_growth")
os.environ.setdefault("KMP_DUPLICATE_LIB_OK", "TRUE")


def run_offline_self_test() -> int:
    """驗證離線打包資料夾內的設定檔、ADB、scrcpy、模板庫、流程圖與離線 PaddleOCR 模型皆可獨立運作。"""
    import cv2
    import numpy as np

    from wos_bot.adb_client import resolve_memu_tool
    from wos_bot.capture import ScrcpyFrameStream
    from wos_bot.config_loader import PROJECT_ROOT, load_config
    from wos_bot.daily_research_bench import DAILY_GITHUB_QUERIES
    from wos_bot.graph_sync import import_graph_from_dir
    from wos_bot.optimal_paths import WATCHED_15_TARGETS, OptimalPathStore
    from wos_bot.path_optimizer import MAX_PATROL_COOLDOWN_SEC, compute_ui_dhash, compute_ui_phash, dhash_hamming
    from wos_bot.screen_graph import ScreenGraphDB
    from wos_bot.vision.fast_features import classify_button_state
    from wos_bot.vision.matcher import RoiTemplateMatcher
    from wos_bot.vision.ocr_engine import RoiOcrEngine

    cfg = load_config()
    adb_exe = resolve_memu_tool(
        "adb.exe",
        (cfg.get("emulator") or {}).get("adb_path", ""),
    )
    scrcpy_jar = PROJECT_ROOT / "vendor" / "scrcpy" / "scrcpy-server.jar"
    ocr_models = PROJECT_ROOT / "vendor" / "paddleocr_models" / "whl"

    matcher = RoiTemplateMatcher(
        templates_yaml=PROJECT_ROOT / "templates.yaml",
        project_root=PROJECT_ROOT,
    )

    tmp_dir = Path(tempfile.mkdtemp(prefix="wos_selftest_"))
    tmp_db = None
    try:
        tmp_db = ScreenGraphDB(db_path=tmp_dir / "test.db", project_root=PROJECT_ROOT)
        imp_res = import_graph_from_dir(tmp_db, PROJECT_ROOT / "screen_graph")
    finally:
        if tmp_db is not None:
            tmp_db.close()
        shutil.rmtree(tmp_dir, ignore_errors=True)

    ocr = RoiOcrEngine(blacklist_yaml=PROJECT_ROOT / "blacklist.yaml")
    canvas = np.full((64, 240, 3), 255, dtype=np.uint8)
    cv2.putText(canvas, "103800", (18, 46), cv2.FONT_HERSHEY_SIMPLEX, 1.25, (15, 15, 15), 3, cv2.LINE_AA)
    val, raw_ocr = ocr.read_integer(canvas, (0, 0, 240, 64))
    # 驗證 v5 批次單行 OCR、像素指紋快取、dHash 與 scrcpy v2.7 控制封包格式
    batch_res = ocr.read_batch_single_line(canvas, [(0, 0, 240, 64)])
    val_cached, _ = ocr.read_integer(canvas, (0, 0, 240, 64))
    touch_pkt_len = len(ScrcpyFrameStream.pack_touch_packet(0, 360, 640, 720, 1280))
    key_pkt_len = len(ScrcpyFrameStream.pack_keycode_packet(0, 4))
    dhash_val = compute_ui_dhash(canvas, roi=(0, 0, 240, 64))
    dhash_self_dist = dhash_hamming(dhash_val, dhash_val)
    phash_val = compute_ui_phash(canvas, roi=(0, 0, 240, 64))
    phash_self_dist = dhash_hamming(phash_val, phash_val)
    # 驗證 v6 遮罩模板防 NaN、5 態按鈕色判與 RapidFuzz 抗 1 字 OCR 誤讀黑名單
    flat_img = np.full((1280, 720, 3), 128, dtype=np.uint8)
    r_flat = matcher.match_one(flat_img, "btn_left_sidebar_open", use_mask=True)
    flat_nan_safe = (not r_flat.matched) and (r_flat.score == r_flat.score)
    btn_green_st, _ = classify_button_state(np.full((48, 160, 3), (45, 210, 65), dtype=np.uint8))
    bl_typo_blocked, bl_typo_rule = ocr.check_text_blacklisted("确忍消耗500钻右", use_fuzzy=True)
    bl_safe_clear, _ = ocr.check_text_blacklisted("一键领取", use_fuzzy=True)

    opt_store = OptimalPathStore(PROJECT_ROOT / "screen_graph" / "optimal_red_dot_paths.json")

    report = {
        "status": "ok",
        "version": "v6.0",
        "frozen": bool(getattr(sys, "frozen", False)),
        "project_root": str(PROJECT_ROOT),
        "adb_resolved": str(adb_exe) if adb_exe else "",
        "scrcpy_jar_exists": scrcpy_jar.exists(),
        "scrcpy_v27_touch_pkt_bytes": touch_pkt_len,
        "scrcpy_v27_key_pkt_bytes": key_pkt_len,
        "bundled_ocr_models_exist": ocr_models.exists(),
        "templates_loaded": len(matcher.templates),
        "masked_templates_loaded": sum(1 for t in matcher.templates.values() if t.mask_1c is not None),
        "screens_loaded": len(matcher.screens),
        "hud_glyphs_loaded": len(ocr.hud_digits.keys),
        "daily_research_queries_count": len(DAILY_GITHUB_QUERIES),
        "watched_red_dots_5min": len(WATCHED_15_TARGETS),
        "patrol_interval_sec": int(MAX_PATROL_COOLDOWN_SEC),
        "learned_optimal_paths": len(opt_store.learned),
        "graph_screens_imported": imp_res.get("screens_imported", 0),
        "offline_ocr_test_value": val,
        "offline_ocr_cached_value": val_cached,
        "offline_ocr_cache_hits": ocr.cache_hits,
        "offline_ocr_batch_text": batch_res[0].text if batch_res else "",
        "offline_ocr_raw_text": raw_ocr.text,
        "dhash_self_distance": dhash_self_dist,
        "phash_self_distance": phash_self_dist,
        "v6_masked_flat_nan_safe": flat_nan_safe,
        "v6_button_green_state": btn_green_st,
        "v6_rapidfuzz_typo_blocked": bl_typo_blocked,
        "v6_rapidfuzz_typo_rule": bl_typo_rule,
        "v6_safe_button_unblocked": (not bl_safe_clear),
    }
    ok = (
        scrcpy_jar.exists()
        and touch_pkt_len == 32
        and key_pkt_len == 14
        and dhash_self_dist == 0
        and phash_self_dist == 0
        and flat_nan_safe
        and btn_green_st == "green_claim"
        and bl_typo_blocked
        and (not bl_safe_clear)
        and len(matcher.templates) >= 30
        and val == 103800
        and val_cached == 103800
    )
    if not ok:
        report["status"] = "failed"
    if sys.stdout is not None:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if ok else 1


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        if s is not None and hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")

    argv = list(sys.argv[1:])
    if "--self-test" in argv:
        return run_offline_self_test()

    if "--synthesize-skill" in argv:
        from wos_bot.config_loader import PROJECT_ROOT
        from wos_bot.daily_skill_synthesizer import synthesize_daily_best_paths_to_skill

        res = synthesize_daily_best_paths_to_skill(PROJECT_ROOT)
        if sys.stdout is not None:
            print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0

    if "--daily-research-bench" in argv:
        from wos_bot.config_loader import PROJECT_ROOT
        from wos_bot.daily_research_bench import run_daily_research_and_bench

        target_date = None
        if "--date" in argv:
            idx = argv.index("--date")
            if idx + 1 < len(argv):
                target_date = argv[idx + 1]
        max_f = 120
        if "--max-frames" in argv:
            idx = argv.index("--max-frames")
            if idx + 1 < len(argv):
                max_f = max(20, int(argv[idx + 1]))
        res = run_daily_research_and_bench(
            project_root=PROJECT_ROOT,
            target_date=target_date,
            max_frames=max_f,
            skip_github=("--skip-github" in argv),
            skip_ocr=("--skip-ocr" in argv),
        )
        if sys.stdout is not None:
            print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0 if res.get("overall_passed") else 1

    if len(argv) >= 2 and argv[0] == "--tool":
        tool_name = argv[1].strip().lower()
        sys.argv = [f"{sys.argv[0]} ({tool_name})"] + argv[2:]
        if tool_name == "template_tool":
            import template_tool
            return int(template_tool.main() or 0)
        if tool_name == "graph_view":
            import graph_view
            return int(graph_view.main() or 0)
        if tool_name == "benchmark":
            import benchmark
            return int(benchmark.main() or 0)
        if tool_name == "export_graph":
            import export_graph
            return int(export_graph.main() or 0)
        if tool_name == "import_graph":
            import import_graph
            return int(import_graph.main() or 0)
        if tool_name == "launch_control":
            import launch_control
            return int(launch_control.main(sys.argv[1:]) or 0)
        if tool_name == "guardian_30s":
            import guardian_30s
            return int(guardian_30s.main() or 0)
        print(f"未知的 --tool 子工具：{tool_name}", file=sys.stderr)
        return 2

    import run_bot
    return int(run_bot.main() or 0)


if __name__ == "__main__":
    raise SystemExit(main())
