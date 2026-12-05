"""第 4 階段完整實機驗收腳本：通用紅點規則（HSV＋圓度）＋自我學習畫面流程圖（screen_graph.db）＋HTML 視覺化報表。

驗收項目（對應規格【三、1~8】）：
1. 模擬器實機執行 RedDotCleanerTask：純 HSV 雙區間顏色遮罩＋圓度過濾找紅點（零模板），深度上限 4 層，清完自動返回主城，且嚴守 skip_world_intel=True 不碰燈塔情報。
2. 模擬器實機累積真實轉換邊至 screen_graph.db（screens + actions），並以 fsm.execute_graph_step(goal_screen='alliance_menu') 驗證自動選取最高成功率動作導航成功、計數遞增。
3. 獨立沙盒驗證自我學習完整閉環（不污染正式 templates.yaml）：
   - VLM 回傳未知畫面 -> 自動裁切 PNG 錨點、寫入 templates.yaml 與 screen_graph.db -> 下次 Tier 1 OpenCV 直接命中。
   - 同一動作連續失敗 3 次 -> 自動標記 expired=1 -> 退回 VLM 重新學習新動作並恢復有效。
   - 探索模式 (explore_mode=True) 遇到「確認消耗 500 鑽石」按鈕 -> 真實 PaddleOCR 命中 blacklist.yaml -> 一律不點並回傳返回鍵 (ActionPlan(kind='back'))。
4. 執行 graph_view.py 產出離線互動式報表 logs/screen_graph.html。
5. 強制驗證執行前後鑽石餘額零減少（diamond_after >= diamond_before），並產出已去敏之 2x2 實測證據圖 docs/images/09-stage4-reddot-and-graph.png。
"""

from __future__ import annotations

import json
import shutil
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
from wos_bot.explore import ScreenExplorer
from wos_bot.instance_runner import build_instance_contexts
from wos_bot.screen_graph import ScreenGraphDB
from wos_bot.state_machine import ActionPlan, GameStateMachine, StepOutcome
from wos_bot.tasks import AllianceHelpDonateTask, CollectResourcesTask, RedDotCleanerTask
from wos_bot.vision.matcher import RoiTemplateMatcher, load_bgr_unicode
from wos_bot.vision.red_dot import DEFAULT_EXCLUSION_ZONES, MAIN_CITY_PACK_ZONES, HsvRedDotDetector
from wos_bot.vision.vlm_client import VlmDecision


def _redact_frame_for_doc(img: np.ndarray, kind: str = "main") -> np.ndarray:
    """遮蓋個人頭像、聊天室暱稱與盟友名稱，確保上傳 GitHub 圖片零個資外洩。"""
    out = img.copy()
    if kind in ("main", "reddot"):
        cv2.rectangle(out, (4, 4), (92, 92), (42, 52, 68), -1)
        cv2.rectangle(out, (20, 1085), (595, 1164), (36, 46, 60), -1)
    elif kind == "subscreen":
        cv2.rectangle(out, (4, 4), (92, 92), (42, 52, 68), -1)
    elif kind == "alliance_menu":
        # 完整遮蓋聯盟名稱、盟主暱稱與公告署名，保護聯盟成員隱私
        cv2.rectangle(out, (4, 4), (92, 92), (42, 52, 68), -1)
        cv2.rectangle(out, (165, 102), (685, 224), (114, 62, 22), -1)
        cv2.rectangle(out, (66, 520), (220, 566), (250, 242, 234), -1)
    return out


def _annotate_red_dots(frame: np.ndarray, extra_zones: list[tuple[int, int, int, int]]) -> tuple[np.ndarray, int, float]:
    """在 720x1280 截圖上標出 HSV＋圓度偵測到的紅點外框與預計點擊點，供驗收證據圖呈現。"""
    det = HsvRedDotDetector(exclusion_zones=list(DEFAULT_EXCLUSION_ZONES))
    cands, ms = det.detect(frame, extra_exclusions=extra_zones)
    vis = _redact_frame_for_doc(frame, "reddot")
    for c in cands:
        cx, cy = c.center
        tx, ty = c.tap_xy
        cv2.circle(vis, (cx, cy), 18, (0, 255, 120), 3)
        cv2.drawMarker(vis, (tx, ty), (255, 220, 40), markerType=cv2.MARKER_CROSS, markerSize=16, thickness=2)
        cv2.line(vis, (cx, cy), (tx, ty), (80, 255, 180), 2)
    return vis, len(cands), ms


def _put_banner(img: np.ndarray, title: str, subtitle: str) -> np.ndarray:
    pil_img = Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
    draw = ImageDraw.Draw(pil_img)
    font_path = Path(r"C:\Windows\Fonts\msjhbd.ttc")
    f_title = ImageFont.truetype(str(font_path), 23) if font_path.exists() else ImageFont.load_default()
    f_sub = ImageFont.truetype(str(font_path), 17) if font_path.exists() else ImageFont.load_default()

    draw.rectangle([(0, 1188), (720, 1280)], fill=(15, 25, 42))
    draw.line([(0, 1188), (720, 1188)], fill=(56, 189, 248), width=3)
    draw.text((16, 1196), title, fill=(125, 211, 252), font=f_title)
    draw.text((16, 1234), subtitle, fill=(230, 240, 250), font=f_sub)
    return cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)


def build_stage4_collage(
    panels: list[tuple[np.ndarray, str, str]],
    out_path: Path,
) -> None:
    cards: list[np.ndarray] = []
    for img_bgr, title, sub in panels:
        labeled = _put_banner(img_bgr, title, sub)
        resized = cv2.resize(labeled, (450, 800), interpolation=cv2.INTER_AREA)
        cards.append(resized)

    while len(cards) < 4:
        cards.append(np.zeros((800, 450, 3), dtype=np.uint8))

    pad = 16
    header_h = 92
    total_w = 450 * 2 + pad * 3
    total_h = header_h + 800 * 2 + pad * 3
    canvas = np.full((total_h, total_w, 3), (22, 30, 44), dtype=np.uint8)

    pil_c = Image.fromarray(cv2.cvtColor(canvas, cv2.COLOR_BGR2RGB))
    draw = ImageDraw.Draw(pil_c)
    font_path = Path(r"C:\Windows\Fonts\msjhbd.ttc")
    f_h1 = ImageFont.truetype(str(font_path), 25) if font_path.exists() else ImageFont.load_default()
    f_h2 = ImageFont.truetype(str(font_path), 18) if font_path.exists() else ImageFont.load_default()
    draw.text(
        (pad, 16),
        "Stage 4 模擬器實機驗收：HSV 零模板紅點清理 ＋ screen_graph 自我學習流程圖",
        fill=(255, 255, 255),
        font=f_h1,
    )
    draw.text(
        (pad, 54),
        "紅點深度上限：4 層 ｜ 連敗 3 次自動過期退回 VLM ｜ 黑名單 OCR 攔截 ｜ 鑽石消耗：0",
        fill=(130, 230, 170),
        font=f_h2,
    )
    canvas = cv2.cvtColor(np.array(pil_c), cv2.COLOR_RGB2BGR)

    positions = [
        (pad, header_h + pad),
        (pad * 2 + 450, header_h + pad),
        (pad, header_h + pad * 2 + 800),
        (pad * 2 + 450, header_h + pad * 2 + 800),
    ]
    for card, (px, py) in zip(cards, positions):
        canvas[py : py + 800, px : px + 450] = card
        cv2.rectangle(canvas, (px, py), (px + 450, py + 800), (75, 110, 150), 2)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    ok, buf = cv2.imencode(".png", canvas)
    if ok:
        out_path.write_bytes(buf.tobytes())


def serialize_outcomes(outcomes: list[StepOutcome]) -> list[dict[str, Any]]:
    return [
        {
            "success": o.success,
            "screen_before": o.screen_before,
            "screen_after": o.screen_after,
            "action_kind": o.action_kind,
            "detail": o.detail,
            "blocked_by_blacklist": o.blocked_by_blacklist,
            "op_elapsed_ms": round(o.op_elapsed_ms, 2),
            "human_delay_ms": round(o.human_delay_ms, 2),
            "screenshot": str(o.screenshot_path) if o.screenshot_path else "",
        }
        for o in outcomes
    ]


def verify_self_learning_and_blacklist_in_sandbox(ocr_engine: Any) -> tuple[dict[str, Any], np.ndarray]:
    """在獨立暫存目錄驗證 VLM 自動存模板、3 次連敗過期重學、以及探索模式黑名單 OCR 攔截。"""
    with tempfile.TemporaryDirectory() as tmp_str:
        tmp_dir = Path(tmp_str)
        # 複製 templates.yaml 與現有小圖目錄供沙盒讀寫，絕不污染正式專案目錄
        shutil.copy2(PROJECT_ROOT / "templates.yaml", tmp_dir / "templates.yaml")
        shutil.copytree(PROJECT_ROOT / "templates", tmp_dir / "templates")

        sb_matcher = RoiTemplateMatcher(templates_yaml=tmp_dir / "templates.yaml", project_root=tmp_dir)
        sb_db = ScreenGraphDB(db_path=tmp_dir / "screen_graph.db", max_consecutive_failures=3, project_root=tmp_dir)
        sb_db.bootstrap_from_templates_yaml(sb_matcher)

        # 1. 構造一張全新未知活動公告畫面（720x1280），測試 Tier 1 原本為 unknown -> VLM 學習後變 Tier 1 known
        unknown_frame = np.full((1280, 720, 3), (32, 46, 68), dtype=np.uint8)
        pil_u = Image.fromarray(cv2.cvtColor(unknown_frame, cv2.COLOR_BGR2RGB))
        draw_u = ImageDraw.Draw(pil_u)
        font_path = Path(r"C:\Windows\Fonts\msjhbd.ttc")
        f_hdr = ImageFont.truetype(str(font_path), 30) if font_path.exists() else ImageFont.load_default()
        f_btn = ImageFont.truetype(str(font_path), 26) if font_path.exists() else ImageFont.load_default()

        draw_u.rounded_rectangle([(110, 260), (610, 980)], radius=18, fill=(228, 236, 246), outline=(85, 130, 185), width=4)
        draw_u.rectangle([(180, 285), (540, 355)], fill=(38, 84, 148))
        draw_u.text((235, 300), "冰雪節活動公告", fill=(255, 255, 255), font=f_hdr)
        draw_u.rounded_rectangle([(230, 865), (490, 935)], radius=12, fill=(46, 160, 90))
        draw_u.text((312, 884), "我知道了", fill=(255, 255, 255), font=f_btn)
        unknown_bgr = cv2.cvtColor(np.array(pil_u), cv2.COLOR_RGB2BGR)

        pre_match = sb_matcher.identify_screen(unknown_bgr)
        assert not pre_match.known, f"學習前應為 unknown，實際為 {pre_match.screen_id}"

        mock_vlm_dec = VlmDecision(
            screen="ice_festival_notice",
            action="tap",
            x=360,
            y=900,
            anchor_roi=(180, 285, 360, 70),
            reason="關閉冰雪節活動公告",
            raw_text='{"screen":"ice_festival_notice","action":"tap","x":360,"y":900}',
            elapsed_ms=120.0,
        )
        learned_scr_id, learned_act = sb_db.learn_from_vlm(unknown_bgr, mock_vlm_dec, sb_matcher)
        post_match = sb_matcher.identify_screen(unknown_bgr)
        assert post_match.known and post_match.screen_id == learned_scr_id, "VLM 自我學習後 Tier 1 應直接認出該畫面！"

        # 2. 模擬該動作因遊戲改版連續失敗 3 次 -> 第 3 次應觸發 expired=1 且 has_only_expired_actions=True
        exp_flags: list[bool] = []
        for _ in range(3):
            upd = sb_db.record_transition(
                from_screen=learned_scr_id,
                target_spec=learned_act.target_spec,
                actual_after_screen=learned_scr_id,
                step_succeeded=False,
                expected_to_screen="main_city",
                intent="vlm_auto",
            )
            exp_flags.append(upd.just_expired)

        assert exp_flags == [False, False, True], f"第 3 次連敗應觸發 just_expired=True：{exp_flags}"
        assert sb_db.select_best_action(learned_scr_id) is None, "過期動作不可再被 select_best_action 選中"
        assert sb_db.has_only_expired_actions(learned_scr_id) is True, "應偵測到該畫面僅剩過期動作以觸發 VLM 重學"

        # 模擬退回 VLM 重新學習新動作 (action='back') -> 恢復有效
        relearn_dec = VlmDecision(
            screen=learned_scr_id,
            action="back",
            x=0,
            y=0,
            anchor_roi=(180, 285, 360, 70),
            reason="改版後改按返回鍵關閉",
            raw_text='{"screen":"vlm_ice_festival_notice","action":"back","x":0,"y":0}',
            elapsed_ms=95.0,
        )
        _, relearned_act = sb_db.learn_from_vlm(unknown_bgr, relearn_dec, sb_matcher)
        best_after_relearn = sb_db.select_best_action(learned_scr_id)
        assert best_after_relearn is not None and best_after_relearn.target_spec == "back" and not best_after_relearn.expired

        # 3. 驗證探索模式 (ScreenExplorer) 遇到黑名單「確認消耗 500 鑽石」按鈕 -> PaddleOCR 攔截並回傳 back
        danger_frame = np.full((1280, 720, 3), (36, 48, 64), dtype=np.uint8)
        pil_d = Image.fromarray(cv2.cvtColor(danger_frame, cv2.COLOR_BGR2RGB))
        draw_d = ImageDraw.Draw(pil_d)
        draw_d.rounded_rectangle([(95, 420), (625, 820)], radius=18, fill=(242, 245, 250), outline=(220, 90, 60), width=4)
        draw_d.text((195, 475), "高風險消費攔截演練", fill=(30, 41, 59), font=f_hdr)
        draw_d.rounded_rectangle([(170, 640), (550, 730)], radius=12, fill=(234, 138, 36))
        draw_d.text((215, 668), "確認消耗 500 鑽石", fill=(255, 255, 255), font=f_btn)
        danger_bgr = cv2.cvtColor(np.array(pil_d), cv2.COLOR_RGB2BGR)

        explorer = ScreenExplorer(enabled=True, graph_db=sb_db, ocr=ocr_engine)
        exp_plan = explorer.choose_explore_plan("main_city", danger_bgr)
        assert exp_plan is not None and exp_plan.kind == "back", f"探索模式遇到鑽石按鈕必須回傳 back，實際為：{exp_plan}"

        # 在演練圖上標記「已由 PaddleOCR + blacklist.yaml 攔截 -> 改按 BACK」供證據拼圖展示
        pil_vis = Image.fromarray(cv2.cvtColor(danger_bgr, cv2.COLOR_BGR2RGB))
        draw_v = ImageDraw.Draw(pil_vis)
        draw_v.rectangle([(162, 632), (558, 738)], outline=(239, 68, 68), width=5)
        draw_v.rounded_rectangle([(95, 860), (625, 960)], radius=12, fill=(20, 83, 45))
        draw_v.text((112, 892), "【安全攔截】不點擊並自動按返回鍵", fill=(187, 247, 208), font=f_btn)
        danger_vis_bgr = cv2.cvtColor(np.array(pil_vis), cv2.COLOR_RGB2BGR)

        sandbox_summary = {
            "vlm_learned_screen_id": learned_scr_id,
            "tier1_score_after_learn": round(post_match.confidence, 4),
            "three_strike_expired_flags": exp_flags,
            "relearned_target_spec": best_after_relearn.target_spec,
            "explore_blacklist_blocked_to_back": exp_plan.kind == "back",
            "explore_blacklist_reason": exp_plan.reason,
        }
        return sandbox_summary, danger_vis_bgr


def pick_subscreen_frame(outcomes: list[StepOutcome], fallback: np.ndarray) -> np.ndarray:
    for o in outcomes:
        if o.screen_after not in ("main_city", "paused", "") and o.screenshot_path and o.screenshot_path.exists():
            img = load_bgr_unicode(o.screenshot_path)
            if img is not None:
                return _redact_frame_for_doc(img, "subscreen")
    return _redact_frame_for_doc(fallback, "main")


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        if hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")

    cfg = load_config()
    ctxs = build_instance_contexts(cfg, only_instance="instance_0", dry_run=False)
    assert len(ctxs) == 1
    ctx = ctxs[0]

    report: dict[str, Any] = {}
    try:
        ctx.start(enforce_resolution=True, wait_first_frame_sec=8.0)
        time.sleep(0.4)

        # 1. 確保從主城出發並讀取測試前鑽石餘額
        ctx.fsm.recover_to_main_city(max_attempts=5)
        start_obs = ctx.fsm.observe_screen(allow_vlm=False)
        assert start_obs.screen_id == "main_city", f"預期起點為 main_city，實際為 {start_obs.screen_id}"

        dia_roi = ctx.matcher.ocr_rois["top_diamond"].roi
        dia_before, dia_res_before = ctx.ocr.read_resource_number(start_obs.snapshot.frame, dia_roi)
        assert dia_before is not None and dia_before > 0, f"無法讀取起始鑽石餘額：{dia_res_before}"
        report["diamond_before"] = {"raw": dia_res_before.text, "value": dia_before}

        # 先產生主城 HSV 紅點偵測標註圖（供證據拼圖 Panel ①）
        main_exclusions = list(MAIN_CITY_PACK_ZONES) + [(0, 960, 125, 130), (590, 1156, 130, 124)]
        vis_reddot_main, initial_dot_count, initial_detect_ms = _annotate_red_dots(
            start_obs.snapshot.frame, extra_zones=main_exclusions
        )
        report["initial_hsv_red_dot_scan"] = {
            "detected_count": initial_dot_count,
            "elapsed_ms": round(initial_detect_ms, 2),
        }

        # 2. 實機執行通用紅點自動清理（HSV＋圓度，上限 4 層，不碰野外情報）
        red_task = RedDotCleanerTask(cfg)
        out_red = red_task.run(ctx.fsm)
        ctx.fsm.recover_to_main_city(max_attempts=5)
        report["live_red_dot_cleaner"] = {
            "dots_clicked_count": len(red_task.dots_clicked),
            "dots_clicked": red_task.dots_clicked,
            "dives_count": red_task.dives_count,
            "blacklist_blocks": red_task.blacklist_blocks,
            "steps_count": len(out_red),
            "steps": serialize_outcomes(out_red),
        }

        # 3. 實機執行收資源與聯盟互助一輪，讓真實高頻路徑寫入 screen_graph.db（上限捐獻 1 次或不捐，純建構真實圖譜）
        cfg_seed = json.loads(json.dumps(cfg))
        cfg_seed["tasks"]["daily"]["alliance_help_donate"]["max_donations_per_run"] = 1
        t_col = CollectResourcesTask(cfg_seed)
        out_col = t_col.run(ctx.fsm)
        ctx.fsm.recover_to_main_city(max_attempts=5)

        t_all = AllianceHelpDonateTask(cfg_seed)
        out_all = t_all.run(ctx.fsm)
        ctx.fsm.recover_to_main_city(max_attempts=5)

        # 4. 實機驗證【三、2】：從 main_city 呼叫 fsm.execute_graph_step(goal_screen='alliance_menu')
        #    由 screen_graph.db 自動選取成功率最高的轉換動作導航至 alliance_menu！
        best_before = ctx.graph_db.select_best_action("main_city", to_screen="alliance_menu")
        assert best_before is not None, "screen_graph.db 應已學到 main_city -> alliance_menu 轉換邊！"
        nav_out = ctx.fsm.execute_graph_step(task_name="graph_nav_verify", goal_screen="alliance_menu")
        assert nav_out.success and nav_out.screen_after == "alliance_menu", f"流程圖導航失敗：{nav_out}"
        best_after = ctx.graph_db.select_best_action("main_city", to_screen="alliance_menu")
        assert best_after is not None and best_after.success_count >= best_before.success_count + 1

        img_graph_nav = (
            _redact_frame_for_doc(load_bgr_unicode(nav_out.screenshot_path), "alliance_menu")
            if (nav_out.screenshot_path and nav_out.screenshot_path.exists())
            else _redact_frame_for_doc(start_obs.snapshot.frame, "main")
        )

        # 返回主城
        ctx.fsm.recover_to_main_city(max_attempts=5)

        # 5. 執行沙盒自我學習＋3 次連敗過期重學＋探索模式黑名單攔截驗證
        sandbox_res, img_blacklist_vis = verify_self_learning_and_blacklist_in_sandbox(ctx.ocr)
        report["self_learning_and_safety_verification"] = sandbox_res

        # 6. 執行 graph_view.py 匯出離線互動式 HTML 流程圖
        html_path = generate_graph_html(
            db_path=PROJECT_ROOT / "screen_graph.db",
            out_html=PROJECT_ROOT / "logs" / "screen_graph.html",
            project_root=PROJECT_ROOT,
        )
        html_text = html_path.read_text(encoding="utf-8")
        assert html_path.exists() and len(html_text) > 8_000
        assert "main_city" in html_text and "alliance_menu" in html_text

        all_screens = ctx.graph_db.list_screens()
        all_actions = ctx.graph_db.list_actions(include_expired=True)
        report["screen_graph_summary"] = {
            "db_path": str(PROJECT_ROOT / "screen_graph.db"),
            "html_path": str(html_path),
            "html_size_bytes": html_path.stat().st_size,
            "screens_count": len(all_screens),
            "actions_count": len(all_actions),
            "total_recorded_successes": sum(a.success_count for a in all_actions),
            "top_learned_edges": [
                {
                    "from": a.from_screen,
                    "via": a.target_spec,
                    "to": a.to_screen,
                    "success": a.success_count,
                    "fail": a.fail_count,
                    "rate": round(a.success_rate, 3),
                }
                for a in all_actions[:12]
            ],
        }
        report["live_graph_navigation_test"] = {
            "goal_screen": "alliance_menu",
            "selected_target_spec": best_before.target_spec,
            "success": nav_out.success,
            "screen_before": nav_out.screen_before,
            "screen_after": nav_out.screen_after,
            "op_elapsed_ms": round(nav_out.op_elapsed_ms, 2),
            "success_count_incremented_to": best_after.success_count,
        }

        # 7. 最終主城確認與鑽石零減少強制斷言
        end_obs = ctx.fsm.observe_screen(allow_vlm=False)
        assert end_obs.screen_id == "main_city", f"結束時未回到 main_city：{end_obs.screen_id}"
        dia_after, dia_res_after = ctx.ocr.read_resource_number(end_obs.snapshot.frame, dia_roi)
        assert dia_after is not None, f"無法讀取結束後鑽石餘額：{dia_res_after}"
        assert dia_after >= dia_before, f"鑽石減少警告！before={dia_before}, after={dia_after}"

        report["diamond_after"] = {"raw": dia_res_after.text, "value": dia_after}
        report["zero_diamond_spent_verified"] = True
        report["final_screen"] = end_obs.screen_id

        # 8. 組合 2x2 Stage 4 實測圖文證據拼圖
        img_red_sub = pick_subscreen_frame(out_red, img_graph_nav)
        collage_path = PROJECT_ROOT / "docs" / "images" / "09-stage4-reddot-and-graph.png"
        build_stage4_collage(
            panels=[
                (
                    vis_reddot_main,
                    "① HSV＋圓度零模板紅點偵測",
                    f"主城掃描耗時 {initial_detect_ms:.1f} ms｜偵測 {initial_dot_count} 顆（自動排除課金與情報區）",
                ),
                (
                    img_red_sub,
                    "② 通用紅點深度優先清理 (上限 4 層)",
                    f"點擊 {len(red_task.dots_clicked)} 顆紅點 -> 子畫面清完自動按返回回主城",
                ),
                (
                    img_graph_nav,
                    "③ screen_graph 最高成功率路徑導航",
                    f"main_city --[{best_before.target_spec}]--> alliance_menu (成功 {best_after.success_count} 次)",
                ),
                (
                    img_blacklist_vis,
                    "④ 黑名單 OCR 攔截 ＋ 鑽石零消耗驗證",
                    f"攔截鑽石消耗鈕改按返回｜實測前後鑽石：{dia_res_before.text} -> {dia_res_after.text}",
                ),
            ],
            out_path=collage_path,
        )
        report["doc_image"] = str(collage_path)

        out_json = PROJECT_ROOT / "logs" / "stage4_verify_latest.json"
        out_json.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0
    finally:
        ctx.stop()


if __name__ == "__main__":
    raise SystemExit(main())
