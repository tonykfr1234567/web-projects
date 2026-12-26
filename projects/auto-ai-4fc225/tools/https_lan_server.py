#!/usr/bin/env python3
"""光影導師 AI Camera Coach — 區網自簽 HTTPS 伺服器與手機掃碼連線控制台。

為什麼需要 HTTPS？
iPhone Safari 與 Android Chrome 為了保護使用者隱私，強制規定非本機 (非 localhost) 的區網連線
必須走 HTTPS 加密通道，才允許開啟相機鏡頭 (getUserMedia) 與陀螺儀 (DeviceOrientation)。

安全與整潔設計：
1. 自簽 TLS 憑證統一生成於 %LOCALAPPDATA%/ai-camera-coach-runtime/certs/，
   絕不在專案目錄留下任何 .pem / .key 私鑰檔案。
2. 內建純 Python SVG QR Code 產生器（零外網 API 依賴，100% 本機離線繪製手機連線條碼）。
"""
from __future__ import annotations

import argparse
import datetime
import functools
import http.server
import ipaddress
import json
import os
import pathlib
import socket
import ssl
import threading
import webbrowser

WEB_ROOT = pathlib.Path(__file__).resolve().parents[1]


def detect_lan_ips() -> list[str]:
    ips: list[str] = []
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(('8.8.8.8', 80))
            primary = s.getsockname()[0]
            if primary and not primary.startswith('127.'):
                ips.append(primary)
    except OSError:
        pass

    try:
        _, _, host_ips = socket.gethostbyname_ex(socket.gethostname())
        for ip in host_ips:
            if not ip.startswith('127.') and ip not in ips:
                ips.append(ip)
    except OSError:
        pass

    return ips or ['127.0.0.1']


def runtime_cert_paths() -> tuple[pathlib.Path, pathlib.Path]:
    base = pathlib.Path(os.environ.get('LOCALAPPDATA', str(pathlib.Path.home())))
    cert_dir = base / 'ai-camera-coach-runtime' / 'certs'
    cert_dir.mkdir(parents=True, exist_ok=True)
    return cert_dir / 'lan_cert.pem', cert_dir / 'lan_key.pem'


def ensure_self_signed_cert(lan_ips: list[str]) -> tuple[pathlib.Path, pathlib.Path]:
    cert_path, key_path = runtime_cert_paths()
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import rsa
    from cryptography.x509.oid import NameOID

    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = issuer = x509.Name([
        x509.NameAttribute(NameOID.COMMON_NAME, 'AI Camera Coach LAN HTTPS'),
        x509.NameAttribute(NameOID.ORGANIZATION_NAME, 'AI Camera Coach Local Dev'),
    ])

    san_list: list[x509.GeneralName] = [
        x509.DNSName('localhost'),
        x509.IPAddress(ipaddress.IPv4Address('127.0.0.1')),
    ]
    for ip_str in lan_ips:
        try:
            san_list.append(x509.IPAddress(ipaddress.ip_address(ip_str)))
        except ValueError:
            pass

    now = datetime.datetime.now(datetime.timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(issuer)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(minutes=5))
        .not_valid_after(now + datetime.timedelta(days=825))
        .add_extension(x509.SubjectAlternativeName(san_list), critical=False)
        .sign(key, hashes.SHA256())
    )

    key_path.write_bytes(
        key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.TraditionalOpenSSL,
            encryption_algorithm=serialization.NoEncryption(),
        )
    )
    cert_path.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    return cert_path, key_path


# 輕量純 Python QR Code (Version 3-L, 29x29, 支援網址最高 53 字元 Byte mode)
def _gf_mul(x: int, y: int) -> int:
    r = 0
    for _ in range(8):
        if y & 1:
            r ^= x
        h = x & 0x80
        x = (x << 1) & 0xFF
        if h:
            x ^= 0x11D
        y >>= 1
    return r


def _rs_encode(data: list[int], nsym: int) -> list[int]:
    gen = [1]
    p = 1
    for _ in range(nsym):
        nxt = [0] * (len(gen) + 1)
        for j, g in enumerate(gen):
            nxt[j] ^= g
            nxt[j + 1] ^= _gf_mul(g, p)
        gen = nxt
        p = _gf_mul(p, 2)
    res = data + [0] * nsym
    for i in range(len(data)):
        coef = res[i]
        if coef != 0:
            for j in range(1, len(gen)):
                res[i + j] ^= _gf_mul(gen[j], coef)
    return res[len(data):]


def build_qr_svg(url: str) -> str:
    raw = url.encode('utf-8')
    # Version 3-L: total 70 bytes = 55 data + 15 EC; Version 4-L: 100 bytes = 80 data + 20 EC
    if len(raw) <= 53:
        ver, size, data_cap, ec_len, align = 3, 29, 55, 15, [6, 22]
    else:
        ver, size, data_cap, ec_len, align = 4, 33, 80, 20, [6, 26]

    bits: list[int] = [0, 1, 0, 0]  # Byte mode
    for i in range(7, -1, -1):
        bits.append((len(raw) >> i) & 1)
    for b in raw:
        for i in range(7, -1, -1):
            bits.append((b >> i) & 1)
    for _ in range(min(4, data_cap * 8 - len(bits))):
        bits.append(0)
    while len(bits) % 8 != 0:
        bits.append(0)

    codewords: list[int] = []
    for i in range(0, len(bits), 8):
        v = 0
        for bit in bits[i:i + 8]:
            v = (v << 1) | bit
        codewords.append(v)
    pads = [0xEC, 0x11]
    idx = 0
    while len(codewords) < data_cap:
        codewords.append(pads[idx % 2])
        idx += 1

    full = codewords + _rs_encode(codewords, ec_len)

    grid: list[list[int | None]] = [[None] * size for _ in range(size)]
    reserved = [[False] * size for _ in range(size)]

    def place_finder(r0: int, c0: int) -> None:
        for dr in range(-1, 8):
            for dc in range(-1, 8):
                rr, cc = r0 + dr, c0 + dc
                if 0 <= rr < size and 0 <= cc < size:
                    in_box = (0 <= dr <= 6 and 0 <= dc <= 6)
                    val = 1 if (in_box and (dr in (0, 6) or dc in (0, 6) or (2 <= dr <= 4 and 2 <= dc <= 4))) else 0
                    grid[rr][cc] = val
                    reserved[rr][cc] = True

    place_finder(0, 0)
    place_finder(0, size - 7)
    place_finder(size - 7, 0)

    # Alignment pattern
    ar, ac = align[1], align[1]
    for dr in range(-2, 3):
        for dc in range(-2, 3):
            grid[ar + dr][ac + dc] = 1 if (abs(dr) == 2 or abs(dc) == 2 or (dr == 0 and dc == 0)) else 0
            reserved[ar + dr][ac + dc] = True

    # Timing
    for i in range(8, size - 8):
        if not reserved[6][i]:
            grid[6][i] = 1 if i % 2 == 0 else 0
            reserved[6][i] = True
        if not reserved[i][6]:
            grid[i][6] = 1 if i % 2 == 0 else 0
            reserved[i][6] = True

    # Reserve format info & dark module
    for i in range(9):
        if i != 6:
            reserved[8][i] = True
            reserved[i][8] = True
    for i in range(8):
        reserved[8][size - 1 - i] = True
        reserved[size - 1 - i][8] = True
    grid[size - 8][8] = 1
    reserved[size - 8][8] = True

    all_bits: list[int] = []
    for cw in full:
        for i in range(7, -1, -1):
            all_bits.append((cw >> i) & 1)

    bi = 0
    up = True
    col = size - 1
    while col > 0:
        if col == 6:
            col -= 1
        rows = range(size - 1, -1, -1) if up else range(size)
        for r in rows:
            for c in (col, col - 1):
                if not reserved[r][c]:
                    bit = all_bits[bi] if bi < len(all_bits) else 0
                    bi += 1
                    if (r + c) % 2 == 0:  # Mask 0
                        bit ^= 1
                    grid[r][c] = bit
        up = not up
        col -= 2

    # Format bits for EC level L (01) + Mask 0 (000) => 0x77C4 (15 bits: 111011111000100)
    fmt = 0x77C4
    f_bits = [(fmt >> i) & 1 for i in range(14, -1, -1)]
    coords_a = [(8, 0), (8, 1), (8, 2), (8, 3), (8, 4), (8, 5), (8, 7), (8, 8),
                (7, 8), (5, 8), (4, 8), (3, 8), (2, 8), (1, 8), (0, 8)]
    coords_b = [(size - 1, 8), (size - 2, 8), (size - 3, 8), (size - 4, 8), (size - 5, 8), (size - 6, 8), (size - 7, 8),
                (8, size - 8), (8, size - 7), (8, size - 6), (8, size - 5), (8, size - 4), (8, size - 3), (8, size - 2), (8, size - 1)]
    for idx_f, b in enumerate(f_bits):
        r1, c1 = coords_a[idx_f]
        r2, c2 = coords_b[idx_f]
        grid[r1][c1] = b
        grid[r2][c2] = b

    quiet = 3
    total = size + quiet * 2
    rects = []
    for r in range(size):
        for c in range(size):
            if grid[r][c] == 1:
                rects.append(f'<rect x="{c + quiet}" y="{r + quiet}" width="1" height="1" fill="#0f172a"/>')
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total} {total}" width="210" height="210" shape-rendering="crispEdges">'
        f'<rect width="{total}" height="{total}" rx="2" fill="#ffffff"/>'
        f'{"".join(rects)}</svg>'
    )


class CoachRequestHandler(http.server.SimpleHTTPRequestHandler):
    lan_https_url: str = ''
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.html': 'text/html; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.mjs': 'application/javascript; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.webmanifest': 'application/manifest+json; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
    }

    def log_message(self, fmt: str, *args) -> None:
        return  # 安靜輸出，不洗版

    def end_headers(self) -> None:
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def do_GET(self) -> None:
        if self.path.startswith('/api/lan-info'):
            body = json.dumps({'https_url': self.lan_https_url}).encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.end_headers()
            self.wfile.write(body)
            return

        if self.path.startswith('/lan-connect'):
            cloud_url = 'https://ai-camera-coach.pages.dev'
            cloud_qr_svg = build_qr_svg(cloud_url)
            lan_qr_svg = build_qr_svg(self.lan_https_url)
            html = f"""<!DOCTYPE html>
<html lang="zh-TW">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>光影導師 — 全球雲端 5G 與本機區網雙模掃碼開拍控制台</title>
<style>
  body {{ margin:0; background:#090b10; color:#f8fafc; font-family:"Segoe UI","Microsoft JhengHei",sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:18px; }}
  .card {{ max-width:680px; width:100%; background:#121723; border:1px solid rgba(52,211,153,0.35); border-radius:22px; padding:24px; box-shadow:0 20px 50px rgba(0,0,0,0.6); text-align:center; }}
  h1 {{ font-size:19px; margin:0 0 6px; color:#34d399; }}
  p {{ font-size:13px; color:#cbd5e1; line-height:1.55; margin:0 0 14px; }}
  .dual-grid {{ display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:14px; margin-bottom:14px; }}
  .mode-box {{ background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.1); border-radius:16px; padding:14px; }}
  .mode-box.cloud {{ border-color:rgba(52,211,153,0.55); background:rgba(16,185,129,0.06); }}
  .mode-title {{ font-size:13.5px; font-weight:700; margin-bottom:8px; color:#fef3c7; }}
  .qr-box {{ margin:8px auto; padding:10px; background:#fff; border-radius:14px; width:fit-content; }}
  .qr-box svg {{ width:168px; height:168px; display:block; }}
  .url-pill {{ display:inline-block; padding:6px 10px; border-radius:8px; background:#0a0d14; border:1px solid rgba(255,255,255,0.14); color:#fde68a; font-weight:700; font-size:12px; word-break:break-all; text-decoration:none; margin-top:4px; }}
  .steps {{ text-align:left; background:rgba(255,255,255,0.04); padding:12px 16px; border-radius:14px; font-size:12.5px; line-height:1.6; color:#e2e8f0; }}
  .btn {{ display:inline-block; margin-top:14px; padding:10px 18px; border-radius:12px; background:linear-gradient(135deg,#10b981,#0ea5e9); color:#fff; text-decoration:none; font-weight:700; font-size:13.5px; }}
</style>
</head>
<body>
  <div class="card">
    <h1>📸 光影導師 AI Camera Coach v2.0 雙模控制台</h1>
    <p>支援「全球 5G 免開電腦正式加密版」與「本機區網離線加密版」，手機相機一掃即拍：</p>
    <div class="dual-grid">
      <div class="mode-box cloud">
        <div class="mode-title">☁️ 推薦：全球 5G／免開電腦直連版</div>
        <div class="qr-box">{cloud_qr_svg}</div>
        <a class="url-pill" href="{cloud_url}" target="_blank" rel="noopener">{cloud_url}</a>
        <div style="font-size:11.5px; color:#a7f3d0; margin-top:6px;">正式憑證免警告 · 出門在外隨時開拍</div>
      </div>
      <div class="mode-box">
        <div class="mode-title">🏠 備援：本機區網離線 HTTPS 版</div>
        <div class="qr-box">{lan_qr_svg}</div>
        <a class="url-pill" href="{self.lan_https_url}">{self.lan_https_url}</a>
        <div style="font-size:11.5px; color:#94a3b8; margin-top:6px;">同 Wi-Fi 純內網 · 無外網環境可用</div>
      </div>
    </div>
    <div class="steps">
      <strong>📱 iPhone / Android 安裝到桌面 3 步驟：</strong>
      <ol style="margin:4px 0 0; padding-left:20px;">
        <li>優先掃描左側 <strong>☁️ 全球直連版</strong>（若掃右側區網自簽版，首次請點「顯示詳細資訊／進階 → 繼續前往」）。</li>
        <li>允許開啟相機，並點一下左下角水平儀（或右上 <code>⚙️</code>）授權 <strong>陀螺儀感測</strong>。</li>
        <li>iPhone Safari 點底部 <strong>「分享」→「加入主畫面」</strong>，即刻變身全螢幕無邊框 AI 攝影師 App！</li>
      </ol>
    </div>
    <a class="btn" href="./index.html">🖥️ 直接在本機電腦預覽與模擬調光</a>
  </div>
</body>
</html>"""
            data = html.encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        super().do_GET()


def main() -> None:
    parser = argparse.ArgumentParser(description='啟動光影導師區網 HTTPS 與本機控制台')
    parser.add_argument('--https-port', type=int, default=8443)
    parser.add_argument('--http-port', type=int, default=8088)
    parser.add_argument('--no-browser', action='store_true')
    args = parser.parse_args()

    lan_ips = detect_lan_ips()
    primary_ip = lan_ips[0]
    https_url = f'https://{primary_ip}:{args.https_port}/index.html'
    local_console_url = f'http://127.0.0.1:{args.http_port}/lan-connect'

    cert_path, key_path = ensure_self_signed_cert(lan_ips)

    handler_cls = functools.partial(CoachRequestHandler, directory=str(WEB_ROOT))
    CoachRequestHandler.lan_https_url = https_url

    # 1. 啟動區網 HTTPS 伺服器（供手機開相機與陀螺儀）
    https_httpd = http.server.ThreadingHTTPServer(('0.0.0.0', args.https_port), handler_cls)
    ssl_ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ssl_ctx.load_cert_chain(certfile=str(cert_path), keyfile=str(key_path))
    https_httpd.socket = ssl_ctx.wrap_socket(https_httpd.socket, server_side=True)

    # 2. 啟動本機 HTTP 引導頁（免憑證提示直接看 QR Code 與電腦模擬器）
    http_httpd = http.server.ThreadingHTTPServer(('127.0.0.1', args.http_port), handler_cls)

    threading.Thread(target=https_httpd.serve_forever, daemon=True).start()
    threading.Thread(target=http_httpd.serve_forever, daemon=True).start()

    print('====================================================================')
    print('  光影導師 AI Camera Coach — 區網 HTTPS 相機伺服器已就緒！')
    print(f'  [手機掃碼實拍網址]  {https_url}')
    print(f'  [電腦條碼與預覽頁]  {local_console_url}')
    print(f'  [本機模擬取景直開]  http://127.0.0.1:{args.http_port}/index.html')
    print('  (按 Ctrl+C 可隨時關閉伺服器)')
    print('====================================================================', flush=True)

    if not args.no_browser:
        webbrowser.open(local_console_url)

    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        print('\n已安全關閉伺服器。')


if __name__ == '__main__':
    main()
