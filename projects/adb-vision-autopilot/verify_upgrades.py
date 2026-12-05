"""實戰修復流程圖、驗證最佳路徑（Expected-Time Dijkstra）並量測升級前後效能（verify_upgrades.py）。"""

from __future__ import annotations

import glob
import json
import statistics
import time
from pathlib import Path

import graph_view
from wos_bot.graph_sync import export_graph_to_dir
from wos_bot.screen_graph import ScreenGraphDB
from wos_bot.vision.matcher import RoiTemplateMatcher, load_bgr_unicode
from wos_bot.vision.ocr_engine import RoiOcrEngine
from wos_bot.vision.red_dot import DEFAULT_EXCLUSION_ZONES, MAIN_CITY_PACK_ZONES, HsvRedDotDetector


def main() -> int:
    root = Path(__file__).resolve().parent
    matcher = RoiTemplateMatcher(project_root=root)
    db = ScreenGraphDB(project_root=root)
    synced_screens = db.bootstrap_from_templates_yaml(matcher)

    with db._session() as conn:
        # 1. 解除先前因雙層孤兒程序搶埠或野外返回誤判而遭標記過期的合法模板／返回邊
        unexpired = conn.execute(
            "UPDATE actions SET expired = 0, consecutive_failures = 0 "
            "WHERE (target_spec LIKE 'tpl:%' OR target_spec = 'back') AND expired = 1"
        ).rowcount
        # 2. 永久淘汰從 40 小時日誌確認為無效試探的盲點座標（如 xy:360,895 失敗 311 次、成功率 < 15%）
        pruned = conn.execute(
            "UPDATE actions SET expired = 1, noop_count = 10 "
            "WHERE target_spec LIKE 'xy:%' AND fail_count >= 20 "
            "AND (CAST(success_count AS REAL) / (success_count + fail_count + 1)) < 0.15"
        ).rowcount

    # 3. 寫入新學到的兩個未知畫面安全返回邊與信件退回野外合法邊
    db.record_transition(
        "diamond_donate_confirm_popup",
        "xy:635,353",
        "tech_donate_popup",
        True,
        "tech_donate_popup",
        "alliance_help_donate",
        elapsed_ms=140.0,
    )
    db.record_transition(
        "labyrinth_progress_screen",
        "back",
        "explore_screen",
        True,
        "explore_screen",
        "collect_resources",
        elapsed_ms=170.0,
    )
    db.record_transition(
        "mail_screen",
        "back",
        "world_map",
        True,
        "world_map",
        "claim_mail",
        elapsed_ms=180.0,
    )

    exp_res = export_graph_to_dir(db, root / "screen_graph")
    graph_view.main()

    routes_out = {}
    for goal in (
        "alliance_help_screen",
        "alliance_tech_screen",
        "recruit_screen",
        "march_deploy_screen",
        "arena_challenge_popup",
        "mail_screen",
        "daily_missions_screen",
    ):
        route = db.find_best_route("main_city", goal)
        routes_out[goal] = [
            {
                "from": a.from_screen,
                "via": a.target_spec,
                "to": a.to_screen,
                "smoothed_rate": round(a.smoothed_rate, 3),
                "expected_cost_ms": round(a.expected_cost_ms, 1),
            }
            for a in route
        ]

    shots = sorted(glob.glob(str(root / "logs" / "screenshots" / "**" / "*.png"), recursive=True))[-140:]
    frames = [load_bgr_unicode(Path(p)) for p in shots]
    frames = [f for f in frames if f is not None and f.shape[:2] == (1280, 720)]

    t_id, t_id_cached, t_rd = [], [], []
    unk_count = 0
    det = HsvRedDotDetector(exclusion_zones=list(DEFAULT_EXCLUSION_ZONES))
    for f in frames:
        m1 = matcher.identify_screen(f)
        t_id.append(m1.elapsed_ms)
        if m1.screen_id == "unknown":
            unk_count += 1
        m2 = matcher.identify_screen(f)
        t_id_cached.append(m2.elapsed_ms)
        _, rms = det.detect(
            f,
            extra_exclusions=(MAIN_CITY_PACK_ZONES if m1.screen_id == "main_city" else None),
            strip_mode=("main_city" if m1.screen_id == "main_city" else None),
        )
        t_rd.append(rms)

    ocr = RoiOcrEngine()
    ocr.warmup()
    gray_shot_path = root / "logs" / "screenshots" / "2026-11-17" / "103124_981_instance_0_red_dot_cleaner_ok_tap_xy.png"
    gray_shot = load_bgr_unicode(gray_shot_path)
    t0 = time.perf_counter()
    m_modal = ocr.detect_reward_modal(gray_shot)
    modal_ms = (time.perf_counter() - t0) * 1000.0

    summary = {
        "graph_repair": {
            "synced_screens": synced_screens,
            "unexpired_valid_edges": unexpired,
            "pruned_dead_probes": pruned,
            "exported": exp_res,
        },
        "optimal_routes_from_main_city": routes_out,
        "post_upgrade_vision_latency": {
            "sample_frames": len(frames),
            "identify_screen_avg_ms": round(statistics.mean(t_id), 3),
            "identify_screen_same_frame_cache_ms": round(statistics.mean(t_id_cached), 4),
            "unknown_frames_after_upgrade": unk_count,
            "red_dot_detect_avg_ms": round(statistics.mean(t_rd), 3),
            "red_dot_detect_max_ms": round(max(t_rd), 3),
            "detect_reward_modal_gray_event_ms": round(modal_ms, 3),
            "detect_reward_modal_result": [m_modal[0], m_modal[1]],
        },
    }
    out_file = root / "logs" / "post_upgrade_verification.json"
    out_file.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
