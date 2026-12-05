"""《無盡冬日》720x1280 模板圖片框選截取與 templates.yaml 自動登記工具。

兩種執行模式：
1. 互動框選模式（需要使用者手動框選時才開啟視窗，雙擊 CAPTURE_TEMPLATE.bat 即可啟動）：
   - 自動從 scrcpy 高速串流抓取最新 720x1280 遊戲畫面
   - 滑鼠拖曳框選按鈕或圖示（實線綠框＝模板小圖、虛線黃框＝自動外擴之搜尋 ROI）
   - 輸入模板名稱與所屬畫面後，一鍵存成 templates/720x1280/<名稱>.png 並自動寫入 templates.yaml！
2. 背景無頭指令模式（--headless，絕不跳出任何視窗，供自動化腳本與自我學習使用）：
   python template_tool.py --headless --from-image <png> --name anchor_main_world --crop 605,1170,105,102 --margin 20 --screen main_city --anchor
"""

from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path
from typing import Any, Optional, Tuple

import cv2
import numpy as np
import yaml

from wos_bot.config_loader import PROJECT_ROOT, load_config
from wos_bot.vision.matcher import load_bgr_unicode

TEMPLATES_SUBDIR = Path("templates") / "720x1280"


def compute_expanded_roi(
    crop_box: Tuple[int, int, int, int],
    margin: int = 24,
    frame_size: Tuple[int, int] = (720, 1280),
) -> Tuple[int, int, int, int]:
    """依框選座標 (x, y, w, h) 外擴 margin 像素並限制在 720x1280 畫面範圍內。"""
    fw, fh = frame_size
    cx, cy, cw, ch = crop_box
    rx0 = max(0, cx - margin)
    ry0 = max(0, cy - margin)
    rx1 = min(fw, cx + cw + margin)
    ry1 = min(fh, cy + ch + margin)
    return (int(rx0), int(ry0), int(rx1 - rx0), int(ry1 - ry0))


def load_or_init_templates_yaml(yaml_path: Path) -> dict[str, Any]:
    if yaml_path.exists():
        data = yaml.safe_load(yaml_path.read_text(encoding="utf-8")) or {}
    else:
        data = {}

    data.setdefault("resolution", {"width": 720, "height": 1280, "dpi": 320})
    data.setdefault("screens", {})
    data.setdefault("templates", {})
    data.setdefault("ocr_rois", {})
    return data


def save_templates_yaml(yaml_path: Path, data: dict[str, Any]) -> None:
    header = (
        "# 《無盡冬日 Whiteout Survival》720x1280 (DPI 320) 局部 ROI 模板與畫面特徵登記表\n"
        "# 由 template_tool.py（或 CAPTURE_TEMPLATE.bat）自動維護，亦可手動微調。\n"
        "# 規則：所有模板僅在各自登記的 roi: [x, y, w, h] 區塊內比對，絕不掃描整張畫面。\n\n"
    )
    body = yaml.safe_dump(data, allow_unicode=True, sort_keys=False, default_flow_style=None)
    yaml_path.write_text(header + body, encoding="utf-8")


def save_cropped_template(
    frame_bgr: np.ndarray,
    name: str,
    crop_box: Tuple[int, int, int, int],
    margin: int = 24,
    threshold: float = 0.85,
    screen: str = "",
    is_anchor: bool = False,
    screen_desc: str = "",
    min_anchors: Optional[int] = None,
    screen_priority: Optional[int] = None,
    description: str = "",
    yaml_path: Optional[Path] = None,
    project_root: Optional[Path] = None,
) -> Tuple[Path, Tuple[int, int, int, int]]:
    """裁切模板圖片存為 PNG，並將模板路徑與局部 ROI 自動寫入 templates.yaml。"""
    root = project_root or PROJECT_ROOT
    y_file = yaml_path or (root / "templates.yaml")
    fh, fw = frame_bgr.shape[:2]

    x, y, w, h = [int(v) for v in crop_box]
    if w < 8 or h < 8:
        raise ValueError(f"框選區域過小 ({w}x{h})，請至少框選 8x8 像素以上！")
    x = max(0, min(fw - w, x))
    y = max(0, min(fh - h, y))

    crop_img = frame_bgr[y : y + h, x : x + w]
    out_dir = root / TEMPLATES_SUBDIR
    out_dir.mkdir(parents=True, exist_ok=True)
    out_png = out_dir / f"{name}.png"

    ok, buf = cv2.imencode(".png", crop_img)
    if not ok:
        raise RuntimeError("PNG 編碼失敗")
    out_png.write_bytes(buf.tobytes())

    roi = compute_expanded_roi((x, y, w, h), margin=margin, frame_size=(fw, fh))
    rel_posix = out_png.relative_to(root).as_posix()

    data = load_or_init_templates_yaml(y_file)
    data["templates"][name] = {
        "path": rel_posix,
        "roi": list(roi),
        "threshold": round(float(threshold), 3),
        "screen": screen,
        "description": description or name,
    }

    if screen:
        scr_entry = data["screens"].setdefault(
            screen,
            {
                "description": screen_desc or screen,
                "priority": screen_priority if screen_priority is not None else 100,
                "min_anchors": 1,
                "anchors": [],
            },
        )
        if screen_desc:
            scr_entry["description"] = screen_desc
        if screen_priority is not None:
            scr_entry["priority"] = int(screen_priority)
        if is_anchor and name not in scr_entry["anchors"]:
            scr_entry["anchors"].append(name)
        if min_anchors is not None:
            scr_entry["min_anchors"] = int(min_anchors)
        elif is_anchor and len(scr_entry["anchors"]) > 0 and "min_anchors" not in scr_entry:
            scr_entry["min_anchors"] = len(scr_entry["anchors"])

    save_templates_yaml(y_file, data)
    return out_png, roi


def register_ocr_roi_entry(
    roi_id: str,
    roi: Tuple[int, int, int, int],
    kind: str = "text",
    description: str = "",
    yaml_path: Optional[Path] = None,
) -> None:
    """將數值或倒數專用 OCR ROI 寫入 templates.yaml。"""
    y_file = yaml_path or (PROJECT_ROOT / "templates.yaml")
    data = load_or_init_templates_yaml(y_file)
    data["ocr_rois"][roi_id] = {
        "roi": [int(v) for v in roi],
        "kind": kind,
        "description": description or roi_id,
    }
    save_templates_yaml(y_file, data)


def grab_live_frame(instance_name: Optional[str] = None) -> np.ndarray:
    """從設定檔啟用的模擬器實例抓取一張最新 720x1280 畫面（優先走 scrcpy，失敗退回 adb）。"""
    from wos_bot.adb_client import AdbClient
    from wos_bot.capture import ScrcpyFrameStream

    cfg = load_config()
    emu = cfg["emulator"]
    instances = cfg.get("instances") or []
    selected = None
    for inst in instances:
        if instance_name and inst.get("name") == instance_name:
            selected = inst
            break
        if not instance_name and inst.get("enabled", False):
            selected = inst
            break
    if selected is None:
        selected = instances[0]

    adb = AdbClient(
        adb_path=emu["adb_path"],
        memuc_path=emu["memuc_path"],
        serial=selected["adb_serial"],
        memu_index=int(selected.get("memu_index", 0)),
    )
    if not adb.connect():
        raise RuntimeError(f"無法連上模擬器 {selected['adb_serial']}，請確認逍遙模擬器已啟動！")

    stream_cfg = cfg["stream"]
    stream = ScrcpyFrameStream(
        adb=adb,
        server_jar=PROJECT_ROOT / stream_cfg["server_jar"],
        server_version=str(stream_cfg.get("server_version", "2.7")),
        local_port=int(selected.get("scrcpy_local_port", 27183)),
    )
    try:
        stream.start(wait_first_frame_sec=5.0)
        time.sleep(0.15)
        frame = stream.get_latest_frame(copy=True)
        return frame
    finally:
        stream.stop()
        adb.close()


# -------------------- 互動式圖形框選介面（僅在使用者主動執行時開啟） --------------------

def launch_interactive_gui(initial_frame: np.ndarray, instance_name: Optional[str] = None) -> None:
    import tkinter as tk
    from tkinter import messagebox, ttk
    from PIL import Image, ImageTk

    scale = 0.72  # 720x1280 -> 518x921，適合 1080p / 1440p 螢幕完整顯示
    root = tk.Tk()
    root.title("《無盡冬日》720x1280 模板截取與 ROI 自動登記工具")
    root.resizable(False, False)

    state: dict[str, Any] = {
        "frame_bgr": initial_frame,
        "drag_start": None,
        "crop_box": None,  # (x, y, w, h) in 720x1280 space
        "tk_img": None,
    }

    main_frame = ttk.Frame(root, padding=10)
    main_frame.grid(row=0, column=0, sticky="nsew")

    fh, fw = initial_frame.shape[:2]
    disp_w, disp_h = int(fw * scale), int(fh * scale)
    canvas = tk.Canvas(main_frame, width=disp_w, height=disp_h, cursor="crosshair", bg="#1e1e1e")
    canvas.grid(row=0, column=0, rowspan=20, padx=(0, 14))

    ctrl = ttk.Frame(main_frame)
    ctrl.grid(row=0, column=1, sticky="nw")

    ttk.Label(ctrl, text="1. 滑鼠在左側畫面拖曳框選目標按鈕／圖示", font=("Microsoft JhengHei UI", 10, "bold")).pack(anchor="w", pady=(0, 6))
    coord_var = tk.StringVar(value="尚未框選區域（解析度：720x1280）")
    ttk.Label(ctrl, textvariable=coord_var, foreground="#0066cc").pack(anchor="w", pady=(0, 10))

    def refresh_canvas() -> None:
        rgb = cv2.cvtColor(state["frame_bgr"], cv2.COLOR_BGR2RGB)
        pil_img = Image.fromarray(rgb).resize((disp_w, disp_h), Image.Resampling.BILINEAR)
        state["tk_img"] = ImageTk.PhotoImage(pil_img)
        canvas.delete("all")
        canvas.create_image(0, 0, anchor="nw", image=state["tk_img"])
        if state["crop_box"]:
            cx, cy, cw, ch = state["crop_box"]
            margin_val = int(margin_var.get() or 24)
            rx, ry, rw, rh = compute_expanded_roi((cx, cy, cw, ch), margin=margin_val, frame_size=(fw, fh))
            canvas.create_rectangle(
                rx * scale, ry * scale, (rx + rw) * scale, (ry + rh) * scale,
                outline="#ffcc00", width=2, dash=(4, 3),
            )
            canvas.create_rectangle(
                cx * scale, cy * scale, (cx + cw) * scale, (cy + ch) * scale,
                outline="#00ff66", width=2,
            )
            coord_var.set(f"模板小圖: ({cx}, {cy}, {cw}, {ch})\n搜尋 ROI: [{rx}, {ry}, {rw}, {rh}]")

    def on_press(event: Any) -> None:
        state["drag_start"] = (int(event.x / scale), int(event.y / scale))

    def on_drag(event: Any) -> None:
        if not state["drag_start"]:
            return
        x0, y0 = state["drag_start"]
        x1 = max(0, min(fw, int(event.x / scale)))
        y1 = max(0, min(fh, int(event.y / scale)))
        lx, rx_ = min(x0, x1), max(x0, x1)
        ty, by = min(y0, y1), max(y0, y1)
        if rx_ - lx >= 4 and by - ty >= 4:
            state["crop_box"] = (lx, ty, rx_ - lx, by - ty)
            refresh_canvas()

    canvas.bind("<ButtonPress-1>", on_press)
    canvas.bind("<B1-Motion>", on_drag)
    canvas.bind("<ButtonRelease-1>", on_drag)

    def reload_live() -> None:
        try:
            state["frame_bgr"] = grab_live_frame(instance_name=instance_name)
            refresh_canvas()
        except Exception as exc:
            messagebox.showerror("抓取畫面失敗", str(exc))

    ttk.Button(ctrl, text="重新抓取模擬器最新畫面", command=reload_live).pack(fill="x", pady=(0, 12))

    ttk.Label(ctrl, text="模板英文代號 (必填，如 btn_alliance_help)：").pack(anchor="w")
    name_var = tk.StringVar()
    ttk.Entry(ctrl, textvariable=name_var, width=34).pack(anchor="w", pady=(2, 8))

    ttk.Label(ctrl, text="所屬畫面代號 (如 main_city / world_map)：").pack(anchor="w")
    screen_var = tk.StringVar(value="main_city")
    ttk.Entry(ctrl, textvariable=screen_var, width=34).pack(anchor="w", pady=(2, 8))

    ttk.Label(ctrl, text="繁體中文說明：").pack(anchor="w")
    desc_var = tk.StringVar()
    ttk.Entry(ctrl, textvariable=desc_var, width=34).pack(anchor="w", pady=(2, 8))

    anchor_var = tk.BooleanVar(value=False)
    ttk.Checkbutton(ctrl, text="設為此畫面的特徵錨點小圖 (Anchor)", variable=anchor_var).pack(anchor="w", pady=(2, 8))

    row_params = ttk.Frame(ctrl)
    row_params.pack(fill="x", pady=(2, 10))
    ttk.Label(row_params, text="門檻：").grid(row=0, column=0, sticky="w")
    thresh_var = tk.StringVar(value="0.85")
    ttk.Entry(row_params, textvariable=thresh_var, width=8).grid(row=0, column=1, padx=(2, 12))
    ttk.Label(row_params, text="ROI 外擴(px)：").grid(row=0, column=2, sticky="w")
    margin_var = tk.StringVar(value="24")
    ttk.Entry(row_params, textvariable=margin_var, width=8).grid(row=0, column=3, padx=2)

    status_var = tk.StringVar(value="提示：綠框為模板本身，黃色虛線框為自動寫入 templates.yaml 的局部搜尋 ROI。")
    ttk.Label(ctrl, textvariable=status_var, wraplength=260, foreground="#444444").pack(anchor="w", pady=(6, 12))

    def do_save() -> None:
        if not state["crop_box"]:
            messagebox.showwarning("尚未框選", "請先用滑鼠在左側遊戲畫面上拖曳框選目標圖示！")
            return
        tpl_name = name_var.get().strip()
        if not tpl_name:
            messagebox.showwarning("缺少名稱", "請輸入模板英文代號（例如 btn_claim）！")
            return
        try:
            out_png, saved_roi = save_cropped_template(
                frame_bgr=state["frame_bgr"],
                name=tpl_name,
                crop_box=state["crop_box"],
                margin=int(margin_var.get() or 24),
                threshold=float(thresh_var.get() or 0.85),
                screen=screen_var.get().strip(),
                is_anchor=bool(anchor_var.get()),
                description=desc_var.get().strip(),
            )
            status_var.set(f"已成功儲存：{out_png.name}\n自動寫入 ROI：{list(saved_roi)}")
            messagebox.showinfo("儲存成功", f"模板已存至：\n{out_png}\n\n並已自動更新 templates.yaml！\nROI = {list(saved_roi)}")
        except Exception as exc:
            messagebox.showerror("儲存失敗", str(exc))

    ttk.Button(ctrl, text="儲存模板並自動寫入 templates.yaml", command=do_save).pack(fill="x", ipady=6)
    refresh_canvas()
    root.mainloop()


def parse_box(spec: str) -> Tuple[int, int, int, int]:
    parts = [int(p.strip()) for p in spec.split(",")]
    if len(parts) != 4:
        raise argparse.ArgumentTypeError(f"座標格式必須為 x,y,w,h（收到：{spec}）")
    return (parts[0], parts[1], parts[2], parts[3])


def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="《無盡冬日》720x1280 模板截取與 templates.yaml 自動登記工具")
    parser.add_argument("--headless", action="store_true", help="背景無頭模式（不開啟任何視窗）")
    parser.add_argument("--from-live", action="store_true", help="從目前連線中的模擬器抓取最新 720x1280 影格")
    parser.add_argument("--from-image", type=str, default="", help="從指定 PNG/JPG 圖片檔載入 720x1280 影格")
    parser.add_argument("--instance", type=str, default="", help="指定 config.yaml 的模擬器實例名稱")
    parser.add_argument("--name", type=str, default="", help="無頭模式：模板英文代號")
    parser.add_argument("--crop", type=parse_box, default=None, help="無頭模式：裁切座標 x,y,w,h")
    parser.add_argument("--margin", type=int, default=24, help="搜尋 ROI 外擴像素（預設 24）")
    parser.add_argument("--threshold", type=float, default=0.85, help="OpenCV 模板比對門檻（預設 0.85）")
    parser.add_argument("--screen", type=str, default="", help="所屬畫面代號（例如 main_city）")
    parser.add_argument("--screen-desc", type=str, default="", help="所屬畫面繁中說明")
    parser.add_argument("--screen-priority", type=int, default=None, help="畫面比對優先順序（數字越小越優先）")
    parser.add_argument("--min-anchors", type=int, default=None, help="該畫面至少需命中的錨點數量")
    parser.add_argument("--anchor", action="store_true", help="將此模板登記為所屬畫面的特徵錨點 (Anchor)")
    parser.add_argument("--desc", type=str, default="", help="模板繁體中文說明")
    parser.add_argument("--register-ocr-roi", type=str, default="", help="登記 OCR 專用數值 ROI 代號")
    parser.add_argument("--ocr-roi", type=parse_box, default=None, help="OCR ROI 座標 x,y,w,h")
    parser.add_argument("--ocr-kind", type=str, default="text", help="OCR 類型：integer|resource|ratio|timer|text")

    args = parser.parse_args()

    if args.register_ocr_roi:
        if args.ocr_roi is None:
            raise SystemExit("--register-ocr-roi 必須同時指定 --ocr-roi x,y,w,h")
        register_ocr_roi_entry(
            roi_id=args.register_ocr_roi,
            roi=args.ocr_roi,
            kind=args.ocr_kind,
            description=args.desc,
        )
        print(f"[OK] 已寫入 OCR ROI：{args.register_ocr_roi} -> {list(args.ocr_roi)}")
        return 0

    if args.from_image:
        img = load_bgr_unicode(Path(args.from_image))
        if img is None:
            raise SystemExit(f"無法載入圖片：{args.from_image}")
    else:
        img = grab_live_frame(instance_name=args.instance or None)

    if args.headless:
        if not args.name or args.crop is None:
            raise SystemExit("--headless 模式必須提供 --name 與 --crop x,y,w,h")
        out_png, roi = save_cropped_template(
            frame_bgr=img,
            name=args.name,
            crop_box=args.crop,
            margin=args.margin,
            threshold=args.threshold,
            screen=args.screen,
            is_anchor=args.anchor,
            screen_desc=args.screen_desc,
            min_anchors=args.min_anchors,
            screen_priority=args.screen_priority,
            description=args.desc,
        )
        print(f"[OK] 已儲存模板 {out_png} | 自動寫入 ROI={list(roi)}")
        return 0

    launch_interactive_gui(initial_frame=img, instance_name=args.instance or None)
    return 0


if __name__ == "__main__":
    sys.exit(main())
