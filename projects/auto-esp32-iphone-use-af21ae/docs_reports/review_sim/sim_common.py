"""實機情境模擬與 A/B 優化壓測共用工具模組（純標準函式庫 + Pillow + ffmpeg/ffprobe）。"""

from __future__ import annotations

import asyncio
import hashlib
import io
import json
import math
import os
import random
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import wave
from dataclasses import dataclass, field
from pathlib import Path
from types import SimpleNamespace
from typing import Any, Callable, Dict, List, Optional, Tuple

import uvicorn
from PIL import Image, ImageChops, ImageDraw, ImageStat

PROJECT_ROOT = Path(r"%USERPROFILE%\.gemini\antigravity\scratch\esp32-box3-iphone-agent")
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))


def make_realistic_wav(duration_sec: float = 3.0, sample_rate: int = 16000) -> bytes:
    """產生擬真多諧波語音能量波形的 16-bit 單聲道 WAV 音檔（模擬 BOX-3 麥克風或 Gemini TTS 輸出）。"""
    buf = io.BytesIO()
    n_samples = int(sample_rate * duration_sec)
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray(n_samples * 2)
        # 複合人聲基頻 (180Hz) + 共振峰 (540Hz, 1200Hz) + 音節包絡
        two_pi = 2.0 * math.pi
        for i in range(n_samples):
            t = i / sample_rate
            env = 0.55 + 0.45 * math.sin(two_pi * 3.5 * t)
            sig = (
                0.55 * math.sin(two_pi * 185.0 * t)
                + 0.30 * math.sin(two_pi * 555.0 * t)
                + 0.15 * math.sin(two_pi * 1240.0 * t)
            )
            val = max(-32767, min(32767, int(14000 * env * sig)))
            struct.pack_into("<h", frames, i * 2, val)
        wf.writeframes(bytes(frames))
    return buf.getvalue()


def make_realistic_iphone_image(
    width: int = 1179,
    height: int = 2556,
    scene: str = "home",
    clock_str: str = "09:41",
    scroll_offset: int = 0,
    noise_seed: Optional[int] = None,
) -> Image.Image:
    """繪製高細節度逼真 iPhone 畫面（含文字、卡片、圖示、高頻紋理），反映真實 JPEG 壓縮特性。"""
    img = Image.new("RGB", (width, height), (14, 21, 38))
    draw = ImageDraw.Draw(img)
    sx = width / 480.0
    sy = height / 1040.0

    def S(x: float, y: float) -> Tuple[int, int]:
        return int(x * sx), int(y * sy)

    # 頂部狀態列與動態島
    draw.rounded_rectangle((*S(155, 16), *S(325, 48)), radius=max(4, int(16 * sx)), fill=(3, 7, 18))
    draw.text(S(28, 22), clock_str, fill=(248, 250, 252))
    draw.text(S(382, 22), "5G 94%", fill=(148, 163, 184))

    # 繪製高頻背景紋理（模擬真實桌布／照片卡片細節，避免純色區塊失真壓縮比）
    step = max(8, int(14 * sx))
    for y in range(int(70 * sy), int(980 * sy), step):
        r = 18 + ((y + scroll_offset) % 35)
        g = 28 + ((y * 3 + scroll_offset) % 40)
        b = 52 + ((y * 5) % 50)
        draw.line([(0, y), (width, y)], fill=(r, g, b), width=max(1, step // 2))

    # 通知卡片 / 帳單內容
    y_shift = scroll_offset % 180
    if scene == "home":
        draw.rounded_rectangle(
            (*S(22, 82), *S(458, 226)),
            radius=max(6, int(22 * sx)),
            fill=(30, 41, 59),
            outline=(56, 189, 248),
            width=max(2, int(2 * sx)),
        )
        draw.text(S(42, 102), "Bank Alert: Visa *8821", fill=(56, 189, 248))
        draw.text(S(42, 134), "Spent NT$ 1,280 at Taipei Cafe", fill=(248, 250, 252))
        draw.text(S(42, 166), "2026-11-24 | Tap to inspect details", fill=(203, 213, 225))
        colors = [
            (34, 197, 94), (250, 204, 21), (148, 163, 184), (56, 189, 248),
            (244, 114, 182), (248, 113, 113), (96, 165, 250), (74, 222, 128),
            (167, 139, 250), (251, 146, 60), (45, 212, 191), (232, 121, 249),
        ]
        for idx, col in enumerate(colors):
            c = idx % 4
            r = idx // 4
            x0, y0 = 32 + c * 108, 265 + r * 135
            draw.rounded_rectangle(
                (*S(x0, y0), *S(x0 + 84, y0 + 84)),
                radius=max(6, int(20 * sx)),
                fill=col,
            )
            # 在每個 App 圖示裡加上細線條增加熵值
            draw.ellipse((*S(x0 + 18, y0 + 18), *S(x0 + 66, y0 + 66)), outline=(255, 255, 255), width=max(1, int(2 * sx)))
            draw.text(S(x0 + 14, y0 + 92), f"App{idx+1}", fill=(226, 232, 240))
    elif scene == "feed":
        # 動態捲動清單畫面（模擬社群／購物／設定清單）
        for i in range(6):
            top = 80 + i * 148 - y_shift
            if top < 50 or top > 900:
                continue
            draw.rounded_rectangle(
                (*S(20, top), *S(460, top + 132)),
                radius=max(6, int(18 * sx)),
                fill=(24 + (i * 7) % 30, 36 + (i * 11) % 35, 58 + (i * 13) % 40),
                outline=(71, 85, 105),
                width=max(1, int(2 * sx)),
            )
            draw.rectangle((*S(36, top + 18), *S(126, top + 110)), fill=((i * 53) % 200 + 40, (i * 97) % 180 + 50, 140))
            draw.text(S(142, top + 24), f"Item #{i + 1 + scroll_offset // 40} - NT$ {299 + i * 150}", fill=(248, 250, 252))
            draw.text(S(142, top + 58), "Detailed product description line", fill=(203, 213, 225))
            draw.rounded_rectangle((*S(340, top + 82), *S(444, top + 114)), radius=max(4, int(10 * sx)), fill=(56, 189, 248))
            draw.text(S(362, top + 90), "Open", fill=(10, 15, 30))
    elif scene == "checkout":
        draw.rounded_rectangle((*S(24, 100), *S(456, 620)), radius=max(8, int(24 * sx)), fill=(22, 32, 52), outline=(239, 68, 68), width=max(2, int(2 * sx)))
        draw.text(S(50, 140), "Order Checkout Summary", fill=(248, 250, 252))
        draw.text(S(50, 210), "Total: NT$ 3,490", fill=(250, 204, 21))
        draw.rounded_rectangle((*S(50, 720), *S(430, 810)), radius=max(8, int(20 * sx)), fill=(239, 68, 68))
        draw.text(S(155, 755), "Pay Now (Apple Pay)", fill=(255, 255, 255))

    # 若指定 noise_seed，在少數像素加入微幅壓縮/擷取雜訊（模擬真實 AirPlay 影格雜訊）
    if noise_seed is not None:
        rng = random.Random(noise_seed)
        px = img.load()
        for _ in range(450):
            rx = rng.randint(0, width - 1)
            ry = rng.randint(0, height - 1)
            r, g, b = px[rx, ry]
            d = rng.choice((-2, -1, 1, 2))
            px[rx, ry] = (max(0, min(255, r + d)), max(0, min(255, g + d)), max(0, min(255, b + d)))

    return img


def encode_jpeg_bytes(img: Image.Image, quality: int = 85) -> bytes:
    buf = io.BytesIO()
    img.convert("RGB").save(buf, format="JPEG", quality=quality)
    return buf.getvalue()


def estimate_gemini_image_tokens(width: int, height: int) -> int:
    """
    依 Google Gemini 視覺分塊規則計算圖片 Token 數：
    - 若寬高皆 <= 384px，固定 258 tokens；
    - 否則以 768x768 tile 切分，每個 tile 258 tokens。
    """
    if width <= 384 and height <= 384:
        return 258
    tiles_x = math.ceil(width / 768)
    tiles_y = math.ceil(height / 768)
    return tiles_x * tiles_y * 258


def probe_mp3_bytes(mp3_bytes: bytes) -> Dict[str, Any]:
    """用真實 ffprobe 解析 MP3 實體格式、標頭標籤（ID3v2 / Xing / MPEG Sync）與串流資訊。"""
    ffprobe_bin = shutil.which("ffprobe")
    if not ffprobe_bin:
        raise RuntimeError("找不到 ffprobe")

    has_id3v2 = mp3_bytes[:3] == b"ID3"
    has_xing = (b"Xing" in mp3_bytes[:1024]) or (b"Info" in mp3_bytes[:1024])
    id3_size = 0
    if has_id3v2 and len(mp3_bytes) >= 10:
        # ID3v2 synchsafe size
        s0, s1, s2, s3 = mp3_bytes[6], mp3_bytes[7], mp3_bytes[8], mp3_bytes[9]
        id3_size = 10 + ((s0 << 21) | (s1 << 14) | (s2 << 7) | s3)

    first_frame_offset = id3_size if has_id3v2 and id3_size < len(mp3_bytes) else 0
    starts_with_mpeg_sync = (
        len(mp3_bytes) > first_frame_offset + 1
        and mp3_bytes[first_frame_offset] == 0xFF
        and (mp3_bytes[first_frame_offset + 1] & 0xE0) == 0xE0
    )

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=".mp3") as tf:
            tf.write(mp3_bytes)
            tmp_path = tf.name
        proc = subprocess.run(
            [
                ffprobe_bin,
                "-v",
                "quiet",
                "-print_format",
                "json",
                "-show_format",
                "-show_streams",
                tmp_path,
            ],
            capture_output=True,
            timeout=15,
            check=False,
        )
        if proc.returncode != 0:
            raise RuntimeError(f"ffprobe 解析失敗: {proc.stderr.decode('utf-8', errors='replace')}")
        data = json.loads(proc.stdout.decode("utf-8"))
        stream = (data.get("streams") or [{}])[0]
        fmt = data.get("format") or {}
        return {
            "size_bytes": len(mp3_bytes),
            "size_kb": round(len(mp3_bytes) / 1024.0, 2),
            "codec_name": stream.get("codec_name"),
            "sample_rate": int(stream.get("sample_rate") or 0),
            "channels": int(stream.get("channels") or 0),
            "channel_layout": stream.get("channel_layout"),
            "bit_rate": int(stream.get("bit_rate") or fmt.get("bit_rate") or 0),
            "duration_sec": round(float(fmt.get("duration") or stream.get("duration") or 0.0), 3),
            "has_id3v2_header": has_id3v2,
            "id3v2_bytes": id3_size,
            "has_xing_or_info_tag": has_xing,
            "starts_with_raw_mpeg_sync": (not has_id3v2) and starts_with_mpeg_sync,
            "tags": fmt.get("tags") or {},
        }
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)


class EventLoopStallMonitor:
    """真實 asyncio 事件迴圈阻塞探針：以固定 5ms 排程量測 event-loop stall（毫秒）。"""

    def __init__(self, interval_sec: float = 0.005) -> None:
        self.interval_sec = interval_sec
        self._stop = asyncio.Event()
        self._task: Optional[asyncio.Task[None]] = None
        self.lags_ms: List[float] = []

    async def _loop(self) -> None:
        loop = asyncio.get_running_loop()
        while not self._stop.is_set():
            t0 = loop.time()
            await asyncio.sleep(self.interval_sec)
            elapsed = loop.time() - t0
            lag_ms = max(0.0, (elapsed - self.interval_sec) * 1000.0)
            self.lags_ms.append(lag_ms)

    def start(self) -> None:
        self._stop.clear()
        self.lags_ms.clear()
        self._task = asyncio.create_task(self._loop())

    async def stop_and_summarize(self) -> Dict[str, Any]:
        self._stop.set()
        if self._task:
            await self._task
        s = sorted(self.lags_ms)
        if not s:
            return {"samples": 0, "max_stall_ms": 0.0, "p95_lag_ms": 0.0, "p99_lag_ms": 0.0, "mean_lag_ms": 0.0, "stalls_gt_20ms": 0, "stalls_gt_50ms": 0}
        n = len(s)
        p95 = s[min(n - 1, int(n * 0.95))]
        p99 = s[min(n - 1, int(n * 0.99))]
        return {
            "samples": n,
            "max_stall_ms": round(s[-1], 2),
            "p95_lag_ms": round(p95, 2),
            "p99_lag_ms": round(p99, 2),
            "mean_lag_ms": round(sum(s) / n, 2),
            "stalls_gt_20ms": sum(1 for x in s if x > 20.0),
            "stalls_gt_50ms": sum(1 for x in s if x > 50.0),
        }


class UvicornLocalServer:
    """在背景執行緒啟動真實 uvicorn HTTP/1.1 伺服器（綁定 127.0.0.1 ephemeral port）做端到端協定壓測。"""

    def __init__(self, app: Any) -> None:
        self.app = app
        self.port = self._pick_free_port()
        self.base_url = f"http://127.0.0.1:{self.port}"
        self._server: Optional[uvicorn.Server] = None
        self._thread: Optional[threading.Thread] = None

    @staticmethod
    def _pick_free_port() -> int:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.bind(("127.0.0.1", 0))
            return int(s.getsockname()[1])

    def start(self) -> None:
        config = uvicorn.Config(
            self.app,
            host="127.0.0.1",
            port=self.port,
            log_level="error",
            access_log=False,
        )
        self._server = uvicorn.Server(config)
        self._thread = threading.Thread(target=self._server.run, daemon=True)
        self._thread.start()
        deadline = time.perf_counter() + 8.0
        while time.perf_counter() < deadline:
            if self._server.started:
                return
            time.sleep(0.02)
        raise RuntimeError("無法啟動本機測試 uvicorn 伺服器")

    def stop(self) -> None:
        if self._server:
            self._server.should_exit = True
        if self._thread:
            self._thread.join(timeout=5.0)


class SimulatedNetworkGeminiClient:
    """
    真實網路延遲與故障注入模擬器，精準還原 google-genai 3.x Client 介面。
    可計數 client 初始化次數（連線池複用度）、Files API 上傳/刪除次數、互動呼叫與延遲。
    """

    def __init__(
        self,
        metrics: Dict[str, Any],
        wav_tts_bytes: bytes,
        client_init_ms: float = 28.0,
        upload_ms: float = 160.0,
        delete_ms: float = 65.0,
        stt_ms: float = 240.0,
        chat_ms: float = 290.0,
        tts_ms: float = 340.0,
        fail_files_upload: bool = False,
        chat_reply_factory: Optional[Callable[[Dict[str, Any]], Any]] = None,
    ) -> None:
        self.metrics = metrics
        self.wav_tts_bytes = wav_tts_bytes
        self.upload_ms = upload_ms
        self.delete_ms = delete_ms
        self.stt_ms = stt_ms
        self.chat_ms = chat_ms
        self.tts_ms = tts_ms
        self.fail_files_upload = fail_files_upload
        self.chat_reply_factory = chat_reply_factory

        # 模擬建立新 Client（新 HTTP 連線池 + TLS 握手成本）
        metrics["client_inits"] = metrics.get("client_inits", 0) + 1
        if client_init_ms > 0:
            time.sleep(client_init_ms / 1000.0)

        self.files = SimpleNamespace(upload=self._upload, delete=self._delete)
        self.interactions = SimpleNamespace(create=self._create)

    def _upload(self, file: str) -> Any:
        self.metrics["files_uploads"] = self.metrics.get("files_uploads", 0) + 1
        if self.upload_ms > 0:
            time.sleep(self.upload_ms / 1000.0)
        if self.fail_files_upload:
            raise RuntimeError("503 Files API temporarily unavailable")
        return SimpleNamespace(name=f"files/sim_{self.metrics['files_uploads']}", uri="https://sim.invalid/file", mime_type="audio/wav")

    def _delete(self, name: str) -> None:
        self.metrics["files_deletes"] = self.metrics.get("files_deletes", 0) + 1
        if self.delete_ms > 0:
            time.sleep(self.delete_ms / 1000.0)

    def _create(self, **kwargs: Any) -> Any:
        self.metrics["interactions_calls"] = self.metrics.get("interactions_calls", 0) + 1
        model = str(kwargs.get("model", ""))
        resp_fmt = kwargs.get("response_format") or {}

        # TTS 呼叫
        if resp_fmt.get("type") == "audio" or "tts" in model:
            if self.tts_ms > 0:
                time.sleep(self.tts_ms / 1000.0)
            return SimpleNamespace(
                output_audio=SimpleNamespace(
                    data=self.wav_tts_bytes,
                    mime_type="audio/wav",
                )
            )

        # STT 呼叫
        inp = kwargs.get("input")
        is_stt = "transcribe" in model or (
            isinstance(inp, list) and any(isinstance(p, dict) and p.get("type") == "audio" for p in inp)
        )
        if is_stt:
            if self.stt_ms > 0:
                time.sleep(self.stt_ms / 1000.0)
            return SimpleNamespace(output_text="幫我看一下手機這筆台北咖啡廳刷卡多少錢")

        # Chat / Vision 呼叫
        if self.chat_ms > 0:
            time.sleep(self.chat_ms / 1000.0)
        if self.chat_reply_factory is not None:
            return self.chat_reply_factory(kwargs)
        return SimpleNamespace(
            output_text=json.dumps(
                {
                    "needs_iphone_control": False,
                    "direct_reply": "你手機上顯示台北咖啡廳刷卡一千兩百八十元，尾號八八二一。",
                },
                ensure_ascii=False,
            )
        )
