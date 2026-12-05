#!/usr/bin/env python3
"""把前端 index.html、manifest、圖示上傳到 Worker（存在 D1 assets 表）。token 從 secrets/todo_panel.env 讀。
2026-11-26：圖示改用 assets/icon.svg（霓虹 Wi-Fi 弧線＋晶片電路＋T 字）。PNG 由 headless Chrome 從 SVG 轉出（assets/icon-*.png），
找不到 PNG 時才退回舊的 PIL 繪圖。用法：python3 tools/todo_panel/deploy_assets.py [index.html icon.svg ...]
重新產生 PNG：python3 tools/todo_panel/deploy_assets.py --render-icons"""
import base64, io, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import todo_sync as t
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))

def icon_legacy(size):
    im = Image.new("RGB", (size, size), "#0f172a"); d = ImageDraw.Draw(im)
    r = size // 2; cx, cy = r, int(size * 0.62)
    for i, k in enumerate([0.62, 0.44, 0.26]):
        rr = int(size * k * 0.6); w = max(2, size // 18)
        d.arc([cx - rr, cy - rr, cx + rr, cy + rr], 215, 325, fill=["#3b82f6", "#60a5fa", "#93c5fd"][i], width=w)
    d.ellipse([cx - size // 22, cy - size // 22, cx + size // 22, cy + size // 22], fill="#e5ecf6")
    d.rounded_rectangle([int(size*.62), int(size*.08), int(size*.92), int(size*.38)], radius=size//20, fill="#22c55e")
    d.line([int(size*.67), int(size*.23), int(size*.75), int(size*.31), int(size*.88), int(size*.14)], fill="#0f172a", width=max(2, size//22))
    b = io.BytesIO(); im.save(b, "PNG"); return base64.b64encode(b.getvalue()).decode()

ASSETS = os.path.join(HERE, "assets")
def render_icons():
    import subprocess, tempfile
    html = os.path.join(ASSETS, "_render.html")
    open(html, "w").write('<html><body style="margin:0;background:transparent"><img src="icon.svg" style="width:100vw;height:100vh;display:block"></body></html>')
    for s_ in (512, 192, 180, 64):
        subprocess.run(["google-chrome", "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
                        "--default-background-color=00000000", f"--window-size={s_},{s_}", f"--screenshot={os.path.join(ASSETS, f'icon-{s_}.png')}", "file://" + html],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    os.remove(html); print("icons rendered")
def icon(size):
    f = os.path.join(ASSETS, f"icon-{size}.png")
    if os.path.exists(f): return base64.b64encode(open(f, "rb").read()).decode()
    return icon_legacy(size)

if "--render-icons" in sys.argv: render_icons(); sys.exit(0)
manifest = {"name": "個人與團隊待辦管控台", "short_name": "Wi-Fi 待辦", "start_url": "/", "scope": "/", "display": "standalone",
            "background_color": "#050816", "theme_color": "#050816", "lang": "zh-Hant",
            "icons": [{"src": "/icon.svg", "sizes": "any", "type": "image/svg+xml"}, {"src": "/icon-192.png", "sizes": "192x192", "type": "image/png"}, {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]}
assets = [("index.html", "text/html; charset=utf-8", open(os.path.join(HERE, "index.html"), encoding="utf-8").read(), False),
          ("manifest.webmanifest", "application/manifest+json", json.dumps(manifest, ensure_ascii=False), False),
          ("icon-192.png", "image/png", icon(192), True), ("icon-512.png", "image/png", icon(512), True), ("apple-touch-icon.png", "image/png", icon(180), True), ("favicon.ico", "image/png", icon(64), True),
          ("icon.svg", "image/svg+xml", open(os.path.join(ASSETS, "icon.svg"), encoding="utf-8").read(), False),
          # 2026-11-27 新聞預設圖：@elonmusk X 頭像（get_users_by_username 的 profile_image_url，_normal→_400x400，下載後自存）＋自繪 X 標誌，合成 512×512 正方形
          ("news-fallback.jpg", "image/jpeg", base64.b64encode(open(os.path.join(ASSETS, "news-fallback.jpg"), "rb").read()).decode(), True),
          ("elonmusk-400.jpg", "image/jpeg", base64.b64encode(open(os.path.join(ASSETS, "elonmusk-400.jpg"), "rb").read()).decode(), True),
          ("x-logo.svg", "image/svg+xml", open(os.path.join(ASSETS, "x-logo.svg"), encoding="utf-8").read(), False)]
only = sys.argv[1:]
for p, ct, body, b64 in assets:
    if only and p not in only: continue
    print(t.api("PUT", "/admin/asset", {"path": p, "content_type": ct, "body": body, "b64": b64}))
