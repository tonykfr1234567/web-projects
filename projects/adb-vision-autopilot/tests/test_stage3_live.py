"""第 3 階段完整實機驗收腳本：「收資源＋聯盟幫助／捐獻＋派採集」三大模組化任務實測。

安全鐵律驗證：
1. 全程無視窗背景執行。
2. 執行前後透過 PaddleOCR 讀取頂部鑽石餘額，強制斷言「鑽石零減少（diamond_after >= diamond_before）」。
3. 絕不觸碰燈塔情報（配合聯盟烈焰獠牙存情報公告）、絕不花錢、絕不偵察或攻打玩家城池。
4. 自動產出已隱私去敏之四格實測證據圖 docs/images/07-stage3-tasks-verified.png 與結構化報告 logs/stage3_verify_latest.json。
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from wos_bot.config_loader import load_config
from wos_bot.instance_runner import build_instance_contexts
from wos_bot.state_machine import StepOutcome
from wos_bot.tasks import AllianceHelpDonateTask, CollectResourcesTask, GatherResourcesTask
from wos_bot.vision.matcher import load_bgr_unicode


def _redact_frame_for_doc(img: np.ndarray, kind: str) -> np.ndarray:
    """遮蓋個人頭像、聊天頻道玩家暱稱、聯盟成員名稱與世界地圖座標，保護帳號隱私。"""
    out = img.copy()
    # 左上角頭像（主城與野外共通）
    if kind in ("main", "world", "sidebar"):
        cv2.rectangle(out, (4, 4), (92, 92), (42, 52, 68), -1)
        cv2.rectangle(out, (20, 1085), (495, 1164), (36, 46, 60), -1)
    if kind == "world":
        # 遮蓋底部王國與座標列
        cv2.rectangle(out, (195, 1040), (475, 1090), (42, 52, 68), -1)
    if kind == "alliance_help":
        # 遮蓋求助盟友名稱列
        cv2.rectangle(out, (175, 392), (520, 442), (205, 224, 245), -1)
    return out


def _put_banner(img: np.ndarray, title: str, subtitle: str) -> np.ndarray:
    pil_img = Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
    draw = ImageDraw.Draw(pil_img)
    font_path = Path(r"C:\Windows\Fonts\msjhbd.ttc")
    f_title = ImageFont.truetype(str(font_path), 24) if font_path.exists() else ImageFont.load_default()
    f_sub = ImageFont.truetype(str(font_path), 18) if font_path.exists() else ImageFont.load_default()

    draw.rectangle([(0, 1190), (720, 1280)], fill=(15, 25, 42))
    draw.line([(0, 1190), (720, 1190)], fill=(70, 220, 130), width=3)
    draw.text((18, 1198), title, fill=(110, 245, 155), font=f_title)
    draw.text((18, 1234), subtitle, fill=(230, 240, 250), font=f_sub)
    return cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)


def build_stage3_collage(
    panels: list[tuple[np.ndarray, str, str, str]],
    out_path: Path,
) -> None:
    """將四張 720x1280 實測關鍵截圖縮放拼成一張高清 2x2 圖文證據圖（760x1340 雙欄總寬 1080x1000 比例）。"""
    cards: list[np.ndarray] = []
    for raw_img, redact_kind, title, sub in panels:
        safe = _redact_frame_for_doc(raw_img, redact_kind)
        labeled = _put_banner(safe, title, sub)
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
    f_h1 = ImageFont.truetype(str(font_path), 26) if font_path.exists() else ImageFont.load_default()
    f_h2 = ImageFont.truetype(str(font_path), 18) if font_path.exists() else ImageFont.load_default()
    draw.text(
        (pad, 16),
        "Stage 3 模擬器實機驗收通過：收資源 ＋ 聯盟互助／科技捐獻 ＋ 野外派採集",
        fill=(255, 255, 255),
        font=f_h1,
    )
    draw.text(
        (pad, 54),
        "解析度：720x1280 (DPI 320) ｜ 串流：scrcpy H.264 ｜ 鑽石消耗：0（前後餘額 100% 一致）",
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
            "op_elapsed_ms": round(o.op_elapsed_ms, 2),
            "human_delay_ms": round(o.human_delay_ms, 2),
            "screenshot": str(o.screenshot_path) if o.screenshot_path else "",
        }
        for o in outcomes
    ]


def pick_frame_from_outcomes(outcomes: list[StepOutcome], prefer_after_screens: tuple[str, ...], fallback: np.ndarray) -> np.ndarray:
    # StepOutcome.screenshot_path 儲存的是動作執行後的 after_frame，故優先比對 screen_after
    for o in reversed(outcomes):
        if o.screen_after in prefer_after_screens and o.screenshot_path and o.screenshot_path.exists():
            img = load_bgr_unicode(o.screenshot_path)
            if img is not None:
                return img
    for o in reversed(outcomes):
        if o.screenshot_path and o.screenshot_path.exists():
            img = load_bgr_unicode(o.screenshot_path)
            if img is not None:
                return img
    return fallback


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

        # 先確保回到主城並讀取實測前鑽石餘額
        ctx.fsm.recover_to_main_city(max_attempts=5)
        start_obs = ctx.fsm.observe_screen(allow_vlm=False)
        assert start_obs.screen_id == "main_city", f"預期起點為 main_city，實際為 {start_obs.screen_id}"

        dia_roi = ctx.matcher.ocr_rois["top_diamond"].roi
        dia_before, dia_res_before = ctx.ocr.read_resource_number(start_obs.snapshot.frame, dia_roi)
        assert dia_before is not None and dia_before > 0, f"無法讀取起始鑽石餘額：{dia_res_before}"
        report["diamond_before"] = {"raw": dia_res_before.text, "value": dia_before}

        # --- 任務 1：收資源（探險掛機寶箱＋城鎮倉庫補給） ---
        t1 = CollectResourcesTask(cfg)
        out1 = t1.run(ctx.fsm)
        assert out1 and out1[-1].action_kind == "done", f"收資源任務未正常完成：{serialize_outcomes(out1)}"
        report["task1_collect_resources"] = {
            "claimed_items": t1.claimed_items,
            "steps_count": len(out1),
            "steps": serialize_outcomes(out1),
        }

        # --- 任務 2：聯盟幫助＋科技資源捐獻 ---
        t2 = AllianceHelpDonateTask(cfg)
        out2 = t2.run(ctx.fsm)
        assert out2 and out2[-1].action_kind == "done", f"聯盟幫助捐獻任務未正常完成：{serialize_outcomes(out2)}"
        report["task2_alliance_help_donate"] = {
            "helped_allies": t2.helped_allies,
            "donations_done": t2._donations_done,
            "charges_before": t2.donate_charges_before,
            "charges_after": t2.donate_charges_after,
            "steps_count": len(out2),
            "steps": serialize_outcomes(out2),
        }

        # --- 任務 3：派遣英雄野外採集 ---
        t3 = GatherResourcesTask(cfg)
        out3 = t3.run(ctx.fsm)
        assert out3 and out3[-1].action_kind == "done", f"派採集任務未正常完成：{serialize_outcomes(out3)}"
        report["task3_gather_resources"] = {
            "dispatched": t3._march_dispatched,
            "resource": t3.dispatched_resource,
            "level": t3.dispatched_level,
            "queue_full_abort": t3._queue_full_abort,
            "steps_count": len(out3),
            "steps": serialize_outcomes(out3),
        }

        # --- 最終驗證：回到主城且鑽石餘額零減少 ---
        end_obs = ctx.fsm.observe_screen(allow_vlm=False)
        assert end_obs.screen_id == "main_city", f"實測結束後未回到 main_city：{end_obs.screen_id}"
        dia_after, dia_res_after = ctx.ocr.read_resource_number(end_obs.snapshot.frame, dia_roi)
        assert dia_after is not None, f"無法讀取結束後鑽石餘額：{dia_res_after}"
        assert dia_after >= dia_before, f"鑽石減少警告！before={dia_before}, after={dia_after}"

        report["diamond_after"] = {"raw": dia_res_after.text, "value": dia_after}
        report["zero_diamond_spent_verified"] = True
        report["final_screen"] = end_obs.screen_id

        # 組合 2x2 實測圖文證據拼圖
        img_t1 = pick_frame_from_outcomes(out1, ("congrats_dismiss_popup", "explore_idle_popup", "explore_screen"), start_obs.snapshot.frame)
        img_t2_help = pick_frame_from_outcomes(out2, ("alliance_help_screen",), end_obs.snapshot.frame)
        img_t2_tech = pick_frame_from_outcomes(out2, ("tech_donate_popup",), end_obs.snapshot.frame)
        img_t3 = pick_frame_from_outcomes(out3, ("march_deploy_screen", "resource_tile_popup"), end_obs.snapshot.frame)

        collage_path = PROJECT_ROOT / "docs" / "images" / "07-stage3-tasks-verified.png"
        build_stage3_collage(
            panels=[
                (
                    img_t1,
                    "sidebar",
                    "① 收資源任務 (collect_resources)",
                    f"已領取：{', '.join(t1.claimed_items) or '掛機與倉庫補給'}",
                ),
                (
                    img_t2_help,
                    "alliance_help",
                    "② 聯盟互助 (alliance_help_donate)",
                    f"一鍵全部幫助：{t2.helped_allies}（避開上方禮包廣告）",
                ),
                (
                    img_t2_tech,
                    "tech",
                    "③ 聯盟科技捐獻 (純資源零鑽石)",
                    f"捐獻 {t2._donations_done} 次｜次數 {t2.donate_charges_before}->{t2.donate_charges_after}",
                ),
                (
                    img_t3,
                    "world",
                    "④ 野外派採集 (gather_resources)",
                    f"出征：{t3.dispatched_resource} Lv.{t3.dispatched_level} -> 返回主城（鑽石={dia_res_after.text}）",
                ),
            ],
            out_path=collage_path,
        )
        report["doc_image"] = str(collage_path)

        out_json = PROJECT_ROOT / "logs" / "stage3_verify_latest.json"
        out_json.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0
    finally:
        ctx.stop()


if __name__ == "__main__":
    raise SystemExit(main())
