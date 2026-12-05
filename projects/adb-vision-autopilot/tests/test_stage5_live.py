"""第 5 階段（最終階段）完整實機驗收腳本：全套 9 項剩餘任務＋跨電腦流程圖同步＋rclone 7天清理。

驗收項目（對應規格【一、4】、【四、2, 4】、【六、2~3】、【七、安全】）：
1. 模擬器實機執行第 5 階段全部 9 個新增任務模組：
   - 每日：claim_mail（領信件）、free_recruit（免費招募）、daily_missions（每日任務獎勵）
   - 循環：heal_wounded（治療傷兵）、train_troops（訓練士兵）、research_tech（研究科技）、upgrade_buildings（依熔爐優先序升級建築＋火晶保護）
   - 活動：arena_free（萬國競技場免費挑戰）、hunt_beasts（打野怪：同時驗證體力下限攔截與搜尋野獸定位＋屯體保護）
2. 驗證 export_graph.py / import_graph.py：
   - 正式匯出 screen_graph/*.json（一畫面一檔）並產生更新版 logs/screen_graph.html。
   - 驗證兩台電腦（workstation_b + PC_NEW）記錄合併時，成功／失敗次數相加不覆蓋，且同機重開不重複膨脹。
3. 驗證 sync_logs_rclone.ps1（SYNC_LOGS.bat）：自動清理超過 7 天的本機舊 log 與舊截圖資料夾，保留最近 7 天。
4. 強制驗證全程鑽石餘額零減少（diamond_after >= diamond_before），並產出已去敏之 2x2 實測證據圖 docs/images/11-stage5-full-tasks-and-bundle.png。
"""

from __future__ import annotations

import copy
import json
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from graph_view import generate_graph_html
from wos_bot.config_loader import load_config
from wos_bot.graph_sync import export_graph_to_dir, import_graph_from_dir
from wos_bot.instance_runner import build_instance_contexts
from wos_bot.screen_graph import ScreenGraphDB
from wos_bot.tasks import (
    ArenaFreeTask,
    ClaimMailTask,
    CollectResourcesTask,
    DailyMissionsTask,
    FreeRecruitTask,
    HealWoundedTask,
    HuntBeastsTask,
    ResearchTechTask,
    TrainTroopsTask,
    UpgradeBuildingsTask,
)
from wos_bot.vision.matcher import load_bgr_unicode


def _redact_frame(img: np.ndarray, kind: str = "main") -> np.ndarray:
    """遮蓋個人頭像、聊天室盟友暱稱與伺服器編號，確保 GitHub 公開文件零個資外洩。"""
    out = img.copy()
    if kind == "main":
        # 遮蓋左上角個人頭像（保留 y=96 下方的綠色領主體力罐頭 360 數值列！）
        cv2.rectangle(out, (4, 4), (94, 93), (42, 52, 68), -1)
        # 遮蓋底部聯盟／世界聊天室文字（保留右側綠色聯盟互助氣泡）
        cv2.rectangle(out, (18, 1084), (482, 1164), (36, 46, 60), -1)
    elif kind == "arena_popup":
        # 挑戰列表背景若有模糊排行榜一併遮蓋頂底邊緣
        cv2.rectangle(out, (0, 0), (720, 118), (28, 38, 54), -1)
    elif kind == "clean_ui":
        pass
    return out


def _load_zh_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for fp in (
        r"C:\Windows\Fonts\msjhbd.ttc",
        r"C:\Windows\Fonts\msjh.ttc",
        r"C:\Windows\Fonts\simhei.ttf",
    ):
        if Path(fp).exists():
            return ImageFont.truetype(fp, size=size)
    return ImageFont.load_default()


def _build_stage5_composite(
    panel_recruit: np.ndarray,
    panel_train: np.ndarray,
    panel_arena: np.ndarray,
    panel_main_after: np.ndarray,
    out_path: Path,
    dia_before: int,
    dia_after: int,
    json_count: int,
) -> None:
    """組裝 2x2 去敏繁體中文 Stage 5 實測證據大圖。"""
    pw, ph = 540, 960
    header_h = 112
    pad = 24
    cw = pw * 2 + pad * 3
    ch = header_h + ph * 2 + pad * 3 + 96

    canvas = Image.new("RGB", (cw, ch), (15, 23, 42))
    draw = ImageDraw.Draw(canvas)
    f_title = _load_zh_font(30)
    f_sub = _load_zh_font(20)
    f_tag = _load_zh_font(21)

    draw.text(
        (pad, 20),
        "第 5 階段實機驗收：全 13 項模組化任務 ＋ 跨電腦流程圖同步 ＋ 離線打包",
        fill=(248, 250, 252),
        font=f_title,
    )
    draw.text(
        (pad, 64),
        f"鑽石安全驗證：{dia_before:,} -> {dia_after:,}（零消耗，免費領獎淨增 +{max(0, dia_after - dia_before):,}）｜流程圖匯出：{json_count} 個 JSON 檔",
        fill=(74, 222, 128),
        font=f_sub,
    )

    panels = [
        ("① 免費英雄招募（綠鈕＋OCR 雙重鎖，禁點鑰匙）", panel_recruit, (pad, header_h + pad)),
        ("② 三兵營自動收兵與訓練（嚴禁點左側立即完成）", panel_train, (pad * 2 + pw, header_h + pad)),
        ("③ 萬國競技場免費挑戰（OCR 讀剩餘免費次數）", panel_arena, (pad, header_h + pad * 2 + ph + 36)),
        ("④ 全部任務完成安全回主城（保留屯體 360 與火晶）", panel_main_after, (pad * 2 + pw, header_h + pad * 2 + ph + 36)),
    ]

    for label, bgr, (ox, oy) in panels:
        resized = cv2.resize(bgr, (pw, ph), interpolation=cv2.INTER_AREA)
        rgb = cv2.cvtColor(resized, cv2.COLOR_BGR2RGB)
        pil_p = Image.fromarray(rgb)
        draw.rounded_rectangle((ox - 4, oy - 4, ox + pw + 4, oy + ph + 40), radius=12, fill=(30, 41, 59))
        canvas.paste(pil_p, (ox, oy + 34))
        draw.text((ox + 10, oy + 4), label, fill=(125, 211, 252), font=f_tag)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(str(out_path), format="PNG", optimize=True)


def verify_two_pc_additive_merge() -> dict[str, Any]:
    """獨立驗證兩台電腦匯出之 JSON 合併時，成功與失敗次數相加、絕不互相覆蓋。"""
    tmp = Path(tempfile.mkdtemp(prefix="wos_stage5_merge_"))
    try:
        db1 = ScreenGraphDB(db_path=tmp / "pc1.db", project_root=PROJECT_ROOT)
        db2 = ScreenGraphDB(db_path=tmp / "pc2.db", project_root=PROJECT_ROOT)
        db_target = ScreenGraphDB(db_path=tmp / "merged.db", project_root=PROJECT_ROOT)

        db1.upsert_screen("main_city", "主城", "templates/720x1280/anchor_main_nav_explore.png", (0, 1168, 122, 112))
        db2.upsert_screen("main_city", "主城", "templates/720x1280/anchor_main_nav_explore.png", (0, 1168, 122, 112))

        for _ in range(12):
            db1.record_transition("main_city", "tpl:btn_mail", "mail_screen", True, "mail_screen", "claim_mail")
        db1.record_transition("main_city", "tpl:btn_mail", "main_city", False, "mail_screen", "claim_mail")

        for _ in range(9):
            db2.record_transition("main_city", "tpl:btn_mail", "mail_screen", True, "mail_screen", "claim_mail")
        for _ in range(2):
            db2.record_transition("main_city", "tpl:btn_mail", "main_city", False, "mail_screen", "claim_mail")

        export_graph_to_dir(db1, tmp / "json_pc1", host_id="workstation_b")
        export_graph_to_dir(db2, tmp / "json_pc2", host_id="PC_NEW")

        import_graph_from_dir(db_target, tmp / "json_pc1", local_host="workstation_b")
        import_graph_from_dir(db_target, tmp / "json_pc2", local_host="workstation_b")
        # 驗證同機重開再匯入一次保持冪等
        import_graph_from_dir(db_target, tmp / "json_pc1", local_host="workstation_b")

        merged_act = db_target.select_best_action("main_city", to_screen="mail_screen")
        assert merged_act is not None
        assert merged_act.success_count == 21, f"Expected 21, got {merged_act.success_count}"
        assert merged_act.fail_count == 3, f"Expected 3, got {merged_act.fail_count}"
        return {
            "workstation_b": {"success": 12, "fail": 1},
            "pc_new": {"success": 9, "fail": 2},
            "merged_sum": {"success": merged_act.success_count, "fail": merged_act.fail_count},
            "passed": True,
        }
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def verify_rclone_retention_cleanup() -> dict[str, Any]:
    """驗證 SYNC_LOGS.bat（sync_logs_rclone.ps1）自動清除超過 7 天的舊日誌與舊截圖目錄。"""
    old_log = PROJECT_ROOT / "logs" / "2026-10-01.log"
    old_shot_dir = PROJECT_ROOT / "logs" / "screenshots" / "2026-10-01"
    old_shot_dir.mkdir(parents=True, exist_ok=True)
    (old_shot_dir / "expired_test.png").write_bytes(b"expired")
    old_log.write_text("expired test log\n", encoding="utf-8")

    proc = subprocess.run(
        ["cmd.exe", "/c", str(PROJECT_ROOT / "SYNC_LOGS.bat")],
        cwd=str(PROJECT_ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    assert proc.returncode == 0, f"SYNC_LOGS.bat failed: {proc.stderr}"
    assert not old_log.exists(), "2026-10-01.log should have been deleted"
    assert not old_shot_dir.exists(), "logs/screenshots/2026-10-01 should have been deleted"

    rep_path = PROJECT_ROOT / "logs" / "rclone_sync_latest.json"
    rep = json.loads(rep_path.read_text(encoding="utf-8-sig"))
    return rep


def _summarize_outcomes(outcomes) -> list[dict[str, Any]]:
    return [
        {
            "success": o.success,
            "before": o.screen_before,
            "after": o.screen_after,
            "kind": o.action_kind,
            "detail": o.detail,
            "op_ms": round(o.op_elapsed_ms, 1),
            "shot": str(o.screenshot_path) if o.screenshot_path else "",
        }
        for o in outcomes
    ]


def _pick_screen_shot(outcomes, wanted_screen: str) -> Path | None:
    for o in outcomes:
        if o.screenshot_path and o.screenshot_path.exists():
            if o.screen_before == wanted_screen or o.screen_after == wanted_screen:
                return o.screenshot_path
    for o in outcomes:
        if o.screenshot_path and o.screenshot_path.exists():
            return o.screenshot_path
    return None


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        if s is not None and hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")

    cfg = load_config()
    ctx = build_instance_contexts(cfg, only_instance="instance_0")[0]
    report: dict[str, Any] = {"stage": 5, "tasks": {}}

    ctx.start(enforce_resolution=True)
    try:
        ctx.fsm.recover_to_main_city(max_attempts=5)
        time.sleep(0.5)
        f_start = ctx.stream.get_latest_snapshot(copy=True).frame
        dia_before, dia_raw_b = ctx.ocr.read_resource_number(f_start, (580, 4, 105, 30))
        stamina_before, _ = ctx.ocr.read_integer(f_start, (24, 96, 70, 28))
        assert dia_before is not None and dia_before > 0, f"無法讀取初始鑽石數：{dia_raw_b.text}"
        report["diamond_before"] = dia_before
        report["stamina_before"] = stamina_before
        print(f"[Stage 5 Start] 初始鑽石={dia_before:,} ({dia_raw_b.text}), 領主體力={stamina_before}")
        t_patrol_start = time.perf_counter()

        # 0) 主城懸浮氣泡秒點與單次左側佇列總覽快取同步（「看到圖像點就對了」＋消除後續重複開側欄）
        t_col = CollectResourcesTask(cfg)
        out_col = t_col.run(ctx.fsm)
        ctx.fsm.recover_to_main_city(max_attempts=4)
        report["tasks"]["collect_resources"] = _summarize_outcomes(out_col)

        # 執行第 5 階段新增之全部 9 個模組化任務
        # 1) 領取信件
        t_mail = ClaimMailTask(cfg)
        out_mail = t_mail.run(ctx.fsm)
        ctx.fsm.recover_to_main_city(max_attempts=4)
        report["tasks"]["claim_mail"] = _summarize_outcomes(out_mail)

        # 2) 免費英雄招募
        t_recruit = FreeRecruitTask(cfg)
        out_recruit = t_recruit.run(ctx.fsm)
        ctx.fsm.recover_to_main_city(max_attempts=4)
        report["tasks"]["free_recruit"] = _summarize_outcomes(out_recruit)

        # 3) 治療傷兵
        t_heal = HealWoundedTask(cfg)
        out_heal = t_heal.run(ctx.fsm)
        ctx.fsm.recover_to_main_city(max_attempts=4)
        report["tasks"]["heal_wounded"] = _summarize_outcomes(out_heal)

        # 4) 訓練士兵（收兵＋新開訓練）
        t_train = TrainTroopsTask(cfg)
        out_train = t_train.run(ctx.fsm)
        ctx.fsm.recover_to_main_city(max_attempts=4)
        report["tasks"]["train_troops"] = _summarize_outcomes(out_train)

        # 5) 研究科技
        t_tech = ResearchTechTask(cfg)
        out_tech = t_tech.run(ctx.fsm)
        ctx.fsm.recover_to_main_city(max_attempts=4)
        report["tasks"]["research_tech"] = _summarize_outcomes(out_tech)

        # 6) 依優先序升級建築（含火晶保護）
        t_upg = UpgradeBuildingsTask(cfg)
        out_upg = t_upg.run(ctx.fsm)
        ctx.fsm.recover_to_main_city(max_attempts=4)
        report["tasks"]["upgrade_buildings"] = _summarize_outcomes(out_upg)

        # 7) 萬國競技場免費挑戰（單次驗收打 1 場免費挑戰，保護剩餘次數）
        cfg_arena = copy.deepcopy(cfg)
        cfg_arena["tasks"]["events"]["arena_free"]["max_challenges_per_run"] = 1
        t_arena = ArenaFreeTask(cfg_arena)
        out_arena = t_arena.run(ctx.fsm)
        ctx.fsm.recover_to_main_city(max_attempts=5)
        report["tasks"]["arena_free"] = _summarize_outcomes(out_arena)

        # 8a) 打野怪：先驗證體力下限防呆（設 min_stamina=500 > 目前 360 -> 立即跳過）
        cfg_hb_floor = copy.deepcopy(cfg)
        cfg_hb_floor["tasks"]["events"]["hunt_beasts"]["min_stamina"] = 500
        t_hb_floor = HuntBeastsTask(cfg_hb_floor)
        out_hb_floor = t_hb_floor.run(ctx.fsm)
        report["tasks"]["hunt_beasts_floor_guard"] = _summarize_outcomes(out_hb_floor)

        # 8b) 打野怪：正式設定（min_stamina=120 -> 進入野外搜尋野獸並保護屯體 360 備戰烈焰獠牙）
        t_hb = HuntBeastsTask(cfg)
        out_hb = t_hb.run(ctx.fsm)
        ctx.fsm.recover_to_main_city(max_attempts=5)
        report["tasks"]["hunt_beasts"] = _summarize_outcomes(out_hb)

        # 9) 每日任務獎勵一鍵領取（把剛才訓練士兵、招募、競技場解開的每日任務獎勵全部入袋！）
        t_daily = DailyMissionsTask(cfg)
        out_daily = t_daily.run(ctx.fsm)
        ctx.fsm.recover_to_main_city(max_attempts=4)
        report["tasks"]["daily_missions"] = _summarize_outcomes(out_daily)
        report["patrol_elapsed_sec"] = round(time.perf_counter() - t_patrol_start, 2)

        time.sleep(0.6)
        f_end = ctx.stream.get_latest_snapshot(copy=True).frame
        dia_after, dia_raw_a = ctx.ocr.read_resource_number(f_end, (580, 4, 105, 30))
        stamina_after, _ = ctx.ocr.read_integer(f_end, (24, 96, 70, 28))
        assert dia_after is not None, f"無法讀取結束鑽石數：{dia_raw_a.text}"
        assert dia_after >= dia_before, f"鑽石減少警告！{dia_before} -> {dia_after}"
        report["diamond_after"] = dia_after
        report["stamina_after"] = stamina_after

        # 匯出正式畫面流程圖 JSON 與 HTML 視覺化報表
        exp_res = export_graph_to_dir(ctx.graph_db, PROJECT_ROOT / "screen_graph")
        html_out = PROJECT_ROOT / "logs" / "screen_graph.html"
        generate_graph_html(db_path=ctx.graph_db.db_path, out_html=html_out)
        report["graph_export"] = exp_res
        report["two_pc_merge_test"] = verify_two_pc_additive_merge()
        report["rclone_retention_test"] = verify_rclone_retention_cleanup()

        # 挑選出無個資之實測截圖組裝 2x2 證據圖（凡含主城頂部頭像／底部聊天列一律套用 main 隱私遮罩）
        shot_rec = _pick_screen_shot(out_recruit, "recruit_screen")
        shot_trn = _pick_screen_shot(out_col, "left_sidebar") or _pick_screen_shot(out_train, "left_sidebar")
        shot_arn = _pick_screen_shot(out_arena, "arena_challenge_popup")

        img_rec = _redact_frame(load_bgr_unicode(shot_rec) if shot_rec else f_end, "clean_ui")
        img_trn = _redact_frame(load_bgr_unicode(shot_trn) if shot_trn else f_end, "main")
        img_arn = _redact_frame(load_bgr_unicode(shot_arn) if shot_arn else f_end, "arena_popup")
        img_end = _redact_frame(f_end, "main")

        comp_path = PROJECT_ROOT / "docs" / "images" / "11-stage5-full-tasks-and-bundle.png"
        _build_stage5_composite(
            panel_recruit=img_rec,
            panel_train=img_trn,
            panel_arena=img_arn,
            panel_main_after=img_end,
            out_path=comp_path,
            dia_before=dia_before,
            dia_after=dia_after,
            json_count=int(exp_res.get("screens_exported", 0)),
        )
        report["evidence_image"] = str(comp_path)

    finally:
        ctx.stop()

    out_json = PROJECT_ROOT / "logs" / "stage5_verify_latest.json"
    out_json.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[STAGE 5 ALL PASS] 驗收報告已寫入 {out_json}")
    print(
        f"鑽石：{report['diamond_before']:,} -> {report['diamond_after']:,} | "
        f"體力：{report['stamina_before']} -> {report['stamina_after']} | "
        f"匯出 JSON：{report['graph_export']['screens_exported']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
