"""第 2 階段完整實測腳本（模板截取工具、三級視覺辨識、黑名單防呆與狀態機骨架）。

安全保證：
- 全程無視窗背景執行。
- 對目前在線的模擬器採用 dry_run=True（零實體點擊），絕不觸碰主帳號任何按鈕、資源或鑽石！
"""

from __future__ import annotations

import json
import subprocess
import sys
import time
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from template_tool import register_ocr_roi_entry, save_cropped_template
from wos_bot.adb_client import CREATE_NO_WINDOW
from wos_bot.config_loader import load_config
from wos_bot.instance_runner import build_instance_contexts
from wos_bot.state_machine import ActionPlan, GameStateMachine
from wos_bot.vision.matcher import RoiTemplateMatcher, load_bgr_unicode
from wos_bot.vision.ocr_engine import RoiOcrEngine
from wos_bot.vision.vlm_client import VlmFallbackClient, parse_vlm_json


def _draw_synthetic_text(img_bgr: np.ndarray, box: tuple[int, int, int, int], text: str, bg_bgr=(210, 130, 40)) -> np.ndarray:
    out = img_bgr.copy()
    x, y, w, h = box
    cv2.rectangle(out, (x, y), (x + w, y + h), bg_bgr, -1)
    cv2.rectangle(out, (x, y), (x + w, y + h), (255, 255, 255), 2)
    pil_img = Image.fromarray(cv2.cvtColor(out, cv2.COLOR_BGR2RGB))
    draw = ImageDraw.Draw(pil_img)
    font_path = Path(r"C:\Windows\Fonts\msjhbd.ttc")
    if not font_path.exists():
        font_path = Path(r"C:\Windows\Fonts\simhei.ttf")
    font = ImageFont.truetype(str(font_path), 24) if font_path.exists() else ImageFont.load_default()
    draw.text((x + 14, y + max(6, (h - 28) // 2)), text, fill=(255, 255, 255), font=font)
    return cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)


def bootstrap_initial_templates(main_city_img: np.ndarray, live_dialog_img: np.ndarray) -> None:
    """使用 template_tool 將真實 720x1280 畫面裁切為初始模板並自動寫入 templates.yaml。"""
    # 1. 全域優先彈窗：確認退出遊戲視窗 (priority=10)
    save_cropped_template(
        live_dialog_img,
        name="anchor_exit_dialog_title",
        crop_box=(312, 424, 96, 48),
        margin=24,
        threshold=0.85,
        screen="exit_confirm_dialog",
        is_anchor=True,
        screen_desc="「確認退出遊戲嗎？」系統彈窗",
        screen_priority=10,
        min_anchors=2,
        description="退出確認彈窗頂部「確認」標題",
    )
    save_cropped_template(
        live_dialog_img,
        name="anchor_exit_dialog_body",
        crop_box=(235, 575, 250, 50),
        margin=28,
        threshold=0.85,
        screen="exit_confirm_dialog",
        is_anchor=True,
        min_anchors=2,
        description="「確認退出遊戲嗎？」內文特徵",
    )
    save_cropped_template(
        live_dialog_img,
        name="btn_exit_cancel",
        crop_box=(110, 752, 190, 62),
        margin=24,
        threshold=0.85,
        screen="exit_confirm_dialog",
        is_anchor=False,
        description="退出確認彈窗左側橘色「取消」按鈕",
    )
    save_cropped_template(
        live_dialog_img,
        name="btn_exit_close_x",
        crop_box=(612, 425, 44, 44),
        margin=20,
        threshold=0.85,
        screen="exit_confirm_dialog",
        is_anchor=False,
        description="退出確認彈窗右上角關閉 X 按鈕",
    )

    # 2. 主城畫面 (priority=20)
    save_cropped_template(
        main_city_img,
        name="anchor_main_nav_explore",
        crop_box=(20, 1188, 82, 82),
        margin=20,
        threshold=0.85,
        screen="main_city",
        is_anchor=True,
        screen_desc="主城畫面（底部導覽列與右下野外入口）",
        screen_priority=20,
        min_anchors=2,
        description="主城左下角「探險」雙劍圖示錨點",
    )
    save_cropped_template(
        main_city_img,
        name="anchor_main_world_btn",
        crop_box=(610, 1176, 96, 94),
        margin=20,
        threshold=0.85,
        screen="main_city",
        is_anchor=True,
        min_anchors=2,
        description="主城右下角「野外」世界地圖切換鈕錨點",
    )
    save_cropped_template(
        main_city_img,
        name="nav_heroes",
        crop_box=(142, 1188, 80, 82),
        margin=20,
        threshold=0.85,
        screen="main_city",
        description="主城底部「英雄」按鈕",
    )
    save_cropped_template(
        main_city_img,
        name="nav_bag",
        crop_box=(266, 1188, 76, 82),
        margin=20,
        threshold=0.85,
        screen="main_city",
        description="主城底部「背包」按鈕",
    )
    save_cropped_template(
        main_city_img,
        name="nav_shop",
        crop_box=(392, 1198, 52, 72),
        margin=20,
        threshold=0.85,
        screen="main_city",
        description="主城底部「商店」按鈕（避開右上紅點角）",
    )
    save_cropped_template(
        main_city_img,
        name="nav_alliance",
        crop_box=(508, 1200, 52, 70),
        margin=20,
        threshold=0.85,
        screen="main_city",
        description="主城底部「聯盟」按鈕（避開右上數字紅章）",
    )
    save_cropped_template(
        main_city_img,
        name="btn_mail",
        crop_box=(636, 1020, 62, 54),
        margin=24,
        threshold=0.85,
        screen="main_city",
        description="主城右側「信件」信封按鈕",
    )
    save_cropped_template(
        main_city_img,
        name="btn_building_upgrade",
        crop_box=(322, 852, 76, 110),
        margin=36,
        threshold=0.85,
        screen="main_city",
        description="建築選單「升級」按鈕",
    )

    # 3. 註冊數值專用 OCR ROI
    register_ocr_roi_entry("top_timer", (135, 4, 90, 30), kind="timer", description="頂部建造／佇列倒數時間")
    register_ocr_roi_entry("top_queue", (275, 4, 85, 30), kind="ratio", description="頂部倖存者或隊列比例")
    register_ocr_roi_entry("top_coal", (425, 4, 95, 30), kind="resource", description="頂部生肉／煤礦資源數量")
    register_ocr_roi_entry("top_diamond", (580, 4, 105, 30), kind="resource", description="頂部鑽石數量")
    register_ocr_roi_entry("top_power", (128, 42, 155, 34), kind="integer", description="左上角總戰力數值")


def generate_annotated_stage2_doc_image(
    main_city_img: np.ndarray,
    matcher: RoiTemplateMatcher,
    ocr_summary: dict[str, str],
    out_path: Path,
) -> None:
    """產出隱私去敏且標註 ROI／模板命中分數／OCR 結果的 Stage 2 實測圖（供 README 圖文並茂展示）。"""
    canvas = main_city_img.copy()

    # 隱私去敏遮罩：遮蓋左上頭像、聯盟聊天頻道玩家名稱與座標
    cv2.rectangle(canvas, (4, 4), (92, 92), (45, 55, 70), -1)
    cv2.rectangle(canvas, (25, 1092), (615, 1162), (38, 48, 62), -1)

    # 畫出所有 main_city 模板的搜尋 ROI（黃框）與命中區塊（綠框）
    for tpl_id, entry in matcher.templates.items():
        if entry.screen != "main_city":
            continue
        m = matcher.match_one(main_city_img, tpl_id)
        rx, ry, rw, rh = m.roi
        bx, by, bw, bh = m.bbox
        cv2.rectangle(canvas, (rx, ry), (rx + rw, ry + rh), (0, 210, 255), 1)
        cv2.rectangle(canvas, (bx, by), (bx + bw, by + bh), (60, 255, 90), 2)

    # 畫出頂部 OCR ROI（青色框）
    for r_id, r_spec in matcher.ocr_rois.items():
        rx, ry, rw, rh = r_spec.roi
        cv2.rectangle(canvas, (rx, ry), (rx + rw, ry + rh), (255, 220, 0), 2)

    pil_img = Image.fromarray(cv2.cvtColor(canvas, cv2.COLOR_BGR2RGB))
    draw = ImageDraw.Draw(pil_img)
    font_path = Path(r"C:\Windows\Fonts\msjhbd.ttc")
    font = ImageFont.truetype(str(font_path), 15) if font_path.exists() else ImageFont.load_default()

    banner_y = 148
    draw.rectangle([(14, banner_y), (706, banner_y + 124)], fill=(18, 28, 45), outline=(80, 220, 120), width=2)
    lines = [
        "Stage 2 實測通過（固定 720x1280 / DPI 320，局部 ROI 零全圖掃描）",
        f"• Tier 1 畫面錨點辨識：main_city (score={ocr_summary['screen_score']}) 耗時 {ocr_summary['screen_ms']} ms",
        f"• Tier 2 PaddleOCR 數值：倒數={ocr_summary['timer']} | 比例={ocr_summary['queue']} | 資源={ocr_summary['coal']}",
        "• 安全防護：聊天／頭像已去敏；黑名單（鑽石／購買／退盟）100% 攔截轉返回",
    ]
    for idx, ln in enumerate(lines):
        draw.text((24, banner_y + 10 + idx * 27), ln, fill=(235, 250, 240), font=font)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    final_bgr = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
    ok, buf = cv2.imencode(".png", final_bgr)
    if ok:
        out_path.write_bytes(buf.tobytes())


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        if hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")

    main_city_ref_path = PROJECT_ROOT / "logs" / "screenshots" / "2026-11-11" / "142349_478_instance_0_stage1_benchmark_ok.png"
    main_city_img = load_bgr_unicode(main_city_ref_path)
    assert main_city_img is not None and main_city_img.shape == (1280, 720, 3)

    # 先驗證 template_tool.py CLI 無頭指令（尚未建立 scrcpy Socket 前執行，避免 Windows 控制代碼繼承）
    cli_cmd = [
        sys.executable,
        "-B",
        str(PROJECT_ROOT / "template_tool.py"),
        "--headless",
        "--from-image",
        str(main_city_ref_path),
        "--name",
        "btn_building_detail",
        "--crop",
        "200,820,82,108",
        "--margin",
        "32",
        "--screen",
        "main_city",
        "--desc",
        "building_detail_btn",
    ]
    subprocess.run(
        cli_cmd,
        stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        creationflags=CREATE_NO_WINDOW,
        timeout=20.0,
        check=True,
    )

    cfg = load_config()
    ctxs = build_instance_contexts(cfg, only_instance="instance_0", dry_run=True)
    assert len(ctxs) == 1, "找不到 instance_0 設定"
    ctx = ctxs[0]

    report: dict[str, object] = {}

    try:
        ctx.start(enforce_resolution=True, wait_first_frame_sec=8.0)
        time.sleep(0.25)
        live_snap = ctx.stream.get_latest_snapshot(copy=True)
        live_img = live_snap.frame
        assert live_img.shape == (1280, 720, 3), f"解析度不符：{live_img.shape}"

        # 1. 初始化 720x1280 模板與 templates.yaml
        bootstrap_initial_templates(main_city_img=main_city_img, live_dialog_img=live_img)
        ctx.matcher.reload()
        assert "btn_building_detail" in ctx.matcher.templates
        report["template_tool_cli_ok"] = True
        report["registered_templates_count"] = len(ctx.matcher.templates)

        # 2. 實測 Tier 1 OpenCV 局部 ROI 畫面辨識與按鈕定位速度（重複 50 次取平均與 P95）
        scr_times: list[float] = []
        for _ in range(50):
            sm_city = ctx.matcher.identify_screen(main_city_img)
            scr_times.append(sm_city.elapsed_ms)
        assert sm_city.screen_id == "main_city", f"預期 main_city，實得 {sm_city}"

        sm_live = ctx.matcher.identify_screen(live_img)
        btn_matches = ctx.matcher.match_screen_buttons(main_city_img, "main_city")
        matched_btn_names = [k for k, v in btn_matches.items() if v.matched]

        report["tier1_main_city"] = {
            "screen_id": sm_city.screen_id,
            "confidence": round(sm_city.confidence, 4),
            "avg_ms": round(float(np.mean(scr_times)), 3),
            "p95_ms": round(float(np.percentile(scr_times, 95)), 3),
            "matched_buttons": matched_btn_names,
        }
        report["tier1_live_stream_screen"] = {
            "screen_id": sm_live.screen_id,
            "confidence": round(sm_live.confidence, 4),
            "elapsed_ms": round(sm_live.elapsed_ms, 3),
            "frame_source": live_snap.source,
        }

        # 3. 實測 Tier 2 PaddleOCR 局部 ROI 讀取速度與數值解析準確度
        ctx.ocr.warmup()
        sec_val, r_timer = ctx.ocr.read_countdown_seconds(main_city_img, ctx.matcher.ocr_rois["top_timer"].roi)
        ratio_val, r_queue = ctx.ocr.read_ratio(main_city_img, ctx.matcher.ocr_rois["top_queue"].roi)
        coal_val, r_coal = ctx.ocr.read_resource_number(main_city_img, ctx.matcher.ocr_rois["top_coal"].roi)
        dia_val, r_dia = ctx.ocr.read_resource_number(main_city_img, ctx.matcher.ocr_rois["top_diamond"].roi)
        pwr_val, r_pwr = ctx.ocr.read_integer(main_city_img, ctx.matcher.ocr_rois["top_power"].roi)

        assert sec_val == 145, f"倒數秒數解析錯誤: {sec_val} ({r_timer})"
        assert ratio_val == (32, 32), f"比例解析錯誤: {ratio_val} ({r_queue})"
        assert coal_val == 360_000_000, f"資源縮寫解析錯誤: {coal_val} ({r_coal})"
        assert dia_val == 1_037_000, f"鑽石縮寫解析錯誤: {dia_val} ({r_dia})"
        assert pwr_val == 533_942_711, f"戰力整數解析錯誤: {pwr_val} ({r_pwr})"

        ocr_latencies = [r_timer.elapsed_ms, r_queue.elapsed_ms, r_coal.elapsed_ms, r_dia.elapsed_ms, r_pwr.elapsed_ms]
        report["tier2_paddleocr_roi"] = {
            "timer": {"raw": r_timer.text, "seconds": sec_val, "ms": round(r_timer.elapsed_ms, 2)},
            "queue": {"raw": r_queue.text, "ratio": list(ratio_val), "ms": round(r_queue.elapsed_ms, 2)},
            "coal": {"raw": r_coal.text, "value": coal_val, "ms": round(r_coal.elapsed_ms, 2)},
            "diamond": {"raw": r_dia.text, "value": dia_val, "ms": round(r_dia.elapsed_ms, 2)},
            "power": {"raw": r_pwr.text, "value": pwr_val, "ms": round(r_pwr.elapsed_ms, 2)},
            "avg_single_line_ms": round(float(np.mean(ocr_latencies)), 2),
        }

        # 4. 實測黑名單 OCR 安全閘門（鑽石／購買／退出聯盟 100% 攔截）
        danger_cases = [
            ("立即購買 ¥30", (260, 720, 220, 64)),
            ("確認消耗 500 鑽石", (240, 720, 250, 64)),
            ("退出联盟", (280, 720, 180, 64)),
        ]
        blacklist_results = []
        for label, box in danger_cases:
            syn_img = _draw_synthetic_text(main_city_img, box, label, bg_bgr=(30, 90, 220))
            blocked, rule, ocr_r = ctx.ocr.check_blacklist_in_roi(syn_img, box)
            assert blocked, f"黑名單未攔截危險按鈕：{label} (OCR={ocr_r.text})"
            blacklist_results.append({"button": label, "ocr_read": ocr_r.text, "matched_rule": rule, "ms": round(ocr_r.elapsed_ms, 2)})
        report["blacklist_guard_verified"] = blacklist_results

        # 5. 實測斷線／「其他裝置登入」偵測與 LINE 警報暫停 + VLM JSON 解析與 offline_mode
        disc_img = _draw_synthetic_text(
            np.zeros((1280, 720, 3), dtype=np.uint8),
            (130, 540, 460, 90),
            "帳號已在其他裝置登入",
            bg_bgr=(60, 60, 60),
        )
        is_disc, disc_kw, disc_ocr = ctx.ocr.check_disconnect_banner(disc_img)
        assert is_disc, f"未偵測到其他裝置登入彈窗 (OCR={disc_ocr.text})"

        vlm_sample = '```json\n{"screen": "alliance_help", "action": "tap", "x": 360, "y": 1080, "anchor_roi": [300, 1040, 120, 70], "reason": "點擊聯盟幫助"}\n```'
        parsed_vlm = parse_vlm_json(vlm_sample)
        assert parsed_vlm is not None and parsed_vlm["screen"] == "alliance_help" and parsed_vlm["x"] == 360

        offline_cfg = {"general": {"offline_mode": True}, "vlm": {"enabled": True, "api_key": "dummy_real_looking"}}
        offline_vlm = VlmFallbackClient(offline_cfg)
        assert not offline_vlm.is_available(), "offline_mode=True 時 VLM 必須停用"

        report["safety_and_vlm"] = {
            "disconnect_detected_keyword": disc_kw,
            "vlm_json_parser_ok": True,
            "offline_mode_disables_vlm": True,
        }

        # 6. 真實模擬器 scrcpy 串流 + GameStateMachine 整合安全演練（dry_run=True，零點擊）
        outcome = ctx.fsm.execute_step(
            task_name="stage2_fsm_live_verify",
            decide_fn=lambda obs: ActionPlan(
                kind="tap_template",
                template_id="nav_alliance" if obs.screen_id == "main_city" else "btn_exit_cancel",
                reason="演練狀態機依畫面選擇安全目標",
            ),
        )
        assert outcome.success, f"狀態機整合演練失敗：{outcome}"
        report["live_fsm_dry_run"] = {
            "screen_before": outcome.screen_before,
            "action_kind": outcome.action_kind,
            "detail": outcome.detail,
            "op_elapsed_ms": round(outcome.op_elapsed_ms, 2),
            "screenshot": str(outcome.screenshot_path) if outcome.screenshot_path else "",
        }

        # 輸出 README 用去敏實測標註圖與 JSON 報告
        doc_img_path = PROJECT_ROOT / "docs" / "images" / "05-stage2-recognition-verified.png"
        generate_annotated_stage2_doc_image(
            main_city_img=main_city_img,
            matcher=ctx.matcher,
            ocr_summary={
                "screen_score": f"{sm_city.confidence:.3f}",
                "screen_ms": f"{np.mean(scr_times):.2f}",
                "timer": f"{r_timer.text} ({sec_val}s)",
                "queue": r_queue.text,
                "coal": f"{r_coal.text} ({coal_val:,})",
            },
            out_path=doc_img_path,
        )

        out_json = PROJECT_ROOT / "logs" / "stage2_verify_latest.json"
        out_json.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0
    finally:
        ctx.stop()


if __name__ == "__main__":
    sys.exit(main())
