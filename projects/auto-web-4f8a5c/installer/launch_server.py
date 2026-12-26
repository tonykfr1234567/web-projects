#!/usr/bin/env python3
"""AI 健身姿勢教練 PWA — 零第三方依賴本機網頁啟動伺服器。

特色：
1. 僅使用 Python 3 標準庫，免安裝任何 pip 套件即可直接執行。
2. 完整設定 PWA、ES Module 與向量圖所需 MIME types（.js / .mjs / .webmanifest / .svg 等）
   並附加 Cache-Control: no-cache，避免瀏覽器或 Service Worker 卡在舊快取。
3. 預設綁定 127.0.0.1:8765（避免觸發 Windows 防火牆詢問彈窗），若連接埠已被佔用則自動遞增尋找可用埠。
4. 支援 --no-browser 與 --port <N> 參數：傳入 --no-browser 時 100% 靜默不開瀏覽器、零彈窗啟動。
"""
from __future__ import annotations

import argparse
import functools
import http.server
import mimetypes
import pathlib
import socket
import sys
import threading
import time
import webbrowser


PROJECT_ROOT = pathlib.Path(__file__).resolve().parent.parent

CUSTOM_MIME_TYPES: dict[str, str] = {
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".md": "text/plain; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
}


def configure_utf8_console() -> None:
    """確保 Windows 終端機或背景子程序擷取輸出時不會因編碼拋出例外。"""
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if callable(reconfigure):
            try:
                reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


class FitnessPWAHandler(http.server.SimpleHTTPRequestHandler):
    """支援正確 MIME 類型與禁快取標頭的靜態檔案處理器。"""

    extensions_map = {
        **mimetypes.types_map,
        **CUSTOM_MIME_TYPES,
    }

    def guess_type(self, path: str) -> str:
        ext = pathlib.Path(path).suffix.lower()
        if ext in CUSTOM_MIME_TYPES:
            return CUSTOM_MIME_TYPES[ext]
        return super().guess_type(path)

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_message(self, fmt: str, *args: object) -> None:
        try:
            msg = fmt % args
            sys.stdout.write(f"[HTTP] {self.address_string()} - {msg}\n")
            sys.stdout.flush()
        except Exception:
            pass


class ReusableThreadingHTTPServer(http.server.ThreadingHTTPServer):
    """支援多執行緒並行載入 ES Modules 且可乾淨重用位址的 HTTP 伺服器。"""

    allow_reuse_address = True
    daemon_threads = True


def detect_lan_ip() -> str:
    """不實際發送封包、零彈窗偵測本機區網 Wi-Fi / 乙太網路 IPv4 位址。"""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.connect(("10.255.255.255", 1))
            ip = sock.getsockname()[0]
            if ip and not ip.startswith("127."):
                return ip
    except OSError:
        pass
    return "<電腦區網IP>"


def bind_available_server(
    host: str,
    preferred_port: int,
    root_dir: pathlib.Path,
    max_tries: int = 50,
) -> tuple[ReusableThreadingHTTPServer, int]:
    """從 preferred_port 開始嘗試綁定，若連接埠被佔用則自動遞增尋找可用埠。"""
    handler_cls = functools.partial(FitnessPWAHandler, directory=str(root_dir))
    last_err: OSError | None = None

    for offset in range(max_tries):
        candidate_port = preferred_port + offset
        if candidate_port > 65535:
            break
        try:
            httpd = ReusableThreadingHTTPServer((host, candidate_port), handler_cls)
            return httpd, candidate_port
        except OSError as exc:
            last_err = exc
            continue

    raise RuntimeError(
        f"無法在 {host}:{preferred_port}..{preferred_port + max_tries - 1} 找到可用連接埠：{last_err}"
    )


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        prog="launch_server.py",
        description="啟動 AI 健身姿勢教練 PWA 本機網頁伺服器（純 Python 標準庫、零第三方依賴）。",
    )
    parser.add_argument(
        "--host",
        default="127.0.0.1",
        help="伺服器綁定位址（預設：127.0.0.1，零防火牆彈窗；若需開放同區網手機連線可設為 0.0.0.0）。",
    )
    parser.add_argument(
        "--port",
        type=int,
        default=8765,
        help="優先使用的連接埠（預設：8765；若被佔用會自動往後遞增尋找可用埠）。",
    )
    parser.add_argument(
        "--lan",
        action="store_true",
        help="捷徑旗標：等同於 --host 0.0.0.0，開放同一 Wi-Fi 區網內的手機或平板連線。",
    )
    parser.add_argument(
        "--no-browser",
        action="store_true",
        help="靜默啟動伺服器，絕對不自動開啟瀏覽器視窗（供背景服務或自動化實測使用）。",
    )
    parser.add_argument(
        "--root",
        type=pathlib.Path,
        default=PROJECT_ROOT,
        help="指定靜態網頁根目錄（預設為專案根目錄）。",
    )
    return parser.parse_args(argv)


def print_startup_banner(host: str, port: int, preferred_port: int, root_dir: pathlib.Path) -> None:
    lan_ip = detect_lan_ip()
    local_url = f"http://localhost:{port}/"
    loopback_url = f"http://127.0.0.1:{port}/"

    print("=" * 72)
    print("  AI 健身姿勢教練 PWA — 本機伺服器已啟動")
    print("=" * 72)
    if port != preferred_port:
        print(f"  [提示] 原連接埠 {preferred_port} 已被佔用，已自動切換至可用連接埠 {port}")
    print(f"  網頁根目錄      : ./{root_dir.name} (相對路徑模式)")
    print(f"  電腦本機開啟網址: {local_url}")
    print(f"  備用本機網址    : {loopback_url}")
    print("-" * 72)
    print("  【電腦與手機連線＆相機開啟說明】")
    print(f"  1. 電腦瀏覽器：請用 Chrome 或 Edge 開啟 {local_url}")
    print("     在 localhost / 127.0.0.1 安全環境下，點擊「開啟相機」即可直接授權網路攝影機；")
    print("     若電腦沒有鏡頭，可直接點「載入標準示範人像」與「啟動互動骨架示範訓練」完整體驗。")
    if host == "0.0.0.0":
        print(f"  2. 區網 Wi-Fi 手機連線：目前已開啟區網模式，手機連上同一 Wi-Fi 後可開啟：")
        print(f"     http://{lan_ip}:{port}/")
    else:
        print("  2. 區網 Wi-Fi 手機連線提示：目前為本機安全模式（127.0.0.1）。")
        print("     若要讓同一 Wi-Fi 的手機直接連線，請加上 --lan 參數啟動：")
        print(f"     python ./installer/launch_server.py --lan --port {port}")
        print(f"     啟動後手機即可連線至 http://{lan_ip}:{port}/")
    print("     （註：手機瀏覽器若透過區網純 HTTP 開啟，受瀏覽器安全限制無法直接串流即時鏡頭，")
    print("       可直接用手機頁面內「上傳／呼叫手機相機拍照」功能，或搭配 HTTPS 通道使用即時骨架。）")
    print("=" * 72)
    print("  按 Ctrl+C 可隨時關閉伺服器。")
    sys.stdout.flush()


def main(argv: list[str] | None = None) -> int:
    configure_utf8_console()
    args = parse_args(argv)

    if args.port < 1 or args.port > 65535:
        sys.stderr.write(f"[錯誤] 連接埠必須介於 1 到 65535 之間（收到：{args.port}）\n")
        return 2

    root_dir = args.root.resolve()
    if not root_dir.is_dir():
        sys.stderr.write("[錯誤] 找不到指定的網頁根目錄，請確認專案目錄結構完整。\n")
        return 2

    bind_host = "0.0.0.0" if args.lan else args.host
    try:
        httpd, bound_port = bind_available_server(bind_host, args.port, root_dir)
    except RuntimeError as exc:
        sys.stderr.write(f"[錯誤] {exc}\n")
        return 1

    print_startup_banner(bind_host, bound_port, args.port, root_dir)

    if not args.no_browser:
        target_url = f"http://localhost:{bound_port}/"

        def _open_browser_later() -> None:
            time.sleep(0.4)
            try:
                webbrowser.open(target_url)
            except Exception:
                pass

        threading.Thread(target=_open_browser_later, daemon=True).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n[停止] 收到中斷訊號，正在關閉伺服器...")
    finally:
        httpd.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
