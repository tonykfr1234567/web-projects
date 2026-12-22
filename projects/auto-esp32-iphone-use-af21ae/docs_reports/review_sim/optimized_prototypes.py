"""
Shadow / Prototype 優化實作（純模擬對比用，絕不修改正式專案目錄）。
針對現有架構的效能瓶頸、事件迴圈阻塞、安全閘門地雷、併發競爭、串流去重與斷線重連提供可實測的優化原型。
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import io
import json
import re
import shutil
import struct
import subprocess
import time
import uuid
from collections import deque
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable, Dict, List, Optional, Tuple

from PIL import Image, ImageChops, ImageStat

from app.box3_openai_compat import clean_text_for_box3_speech
from app.config import AppConfig, DANGEROUS_ACTION_KEYWORDS
from app.iphone_bridge import ActionResult, IPhoneBridge, ScreenFrame
from app.vision_agent import AgentRunResult, AgentStepLog, DualModelVisionAgent, PendingConfirmation, norm_to_pixel


# =============================================================================
# 1. 容錯 JSON 解析器（處理模型偶發輸出 ```json ... ``` 或前後解釋文字）
# =============================================================================
def safe_parse_json(raw_text: str) -> Dict[str, Any]:
    text = (raw_text or "").strip()
    if not text:
        raise ValueError("模型回傳空字串")
    try:
        obj = json.loads(text)
        if isinstance(obj, dict):
            return obj
    except json.JSONDecodeError:
        pass

    # 剝離 Markdown code fence
    m = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, flags=re.DOTALL | re.IGNORECASE)
    if m:
        obj = json.loads(m.group(1))
        if isinstance(obj, dict):
            return obj

    # 最後手段：擷取最外層 { ... }
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        obj = json.loads(text[start : end + 1])
        if isinstance(obj, dict):
            return obj

    raise ValueError(f"無法從模型回應解析 JSON：{text[:80]}")


# =============================================================================
# 2. MP3 轉碼優化（無 ID3v2 / 無 Xing / 輕量 CBR / 非同步串流 TTFB）
# =============================================================================
async def convert_wav_to_mp3_optimized_async(
    wav_bytes: bytes,
    sample_rate: int = 16000,
    bitrate: str = "32k",
    strip_metadata: bool = True,
) -> bytes:
    """非同步執行 ffmpeg，並移除對嵌入式解碼器多餘的 ID3v2 與 Xing 標頭。"""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("找不到 ffmpeg")

    cmd = [
        ffmpeg_bin,
        "-y",
        "-loglevel",
        "error",
        "-f",
        "wav",
        "-i",
        "pipe:0",
        "-codec:a",
        "libmp3lame",
        "-b:a",
        bitrate,
        "-ar",
        str(sample_rate),
        "-ac",
        "1",
    ]
    if strip_metadata:
        cmd.extend(["-map_metadata", "-1", "-id3v2_version", "0", "-write_xing", "0"])
    cmd.extend(["-f", "mp3", "pipe:1"])

    proc = await asyncio.create_subprocess_exec(
        *cmd,
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    stdout, stderr = await asyncio.wait_for(proc.communicate(input=wav_bytes), timeout=30.0)
    if proc.returncode != 0 or not stdout:
        raise RuntimeError(f"ffmpeg 失敗：{stderr.decode('utf-8', errors='replace').strip()}")
    return stdout


async def stream_wav_to_mp3_ttfb_async(
    wav_bytes: bytes,
    sample_rate: int = 16000,
    bitrate: str = "32k",
    chunk_size: int = 2048,
) -> Tuple[bytes, float, float]:
    """
    以非同步 pipe 邊餵 WAV 邊收 MP3，量測首字節延遲 (TTFB ms) 與總耗時 (total ms)。
    """
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("找不到 ffmpeg")

    cmd = [
        ffmpeg_bin,
        "-y",
        "-loglevel",
        "error",
        "-f",
        "wav",
        "-i",
        "pipe:0",
        "-codec:a",
        "libmp3lame",
        "-b:a",
        bitrate,
        "-ar",
        str(sample_rate),
        "-ac",
        "1",
        "-map_metadata",
        "-1",
        "-id3v2_version",
        "0",
        "-write_xing",
        "0",
        "-flush_packets",
        "1",
        "-f",
        "mp3",
        "pipe:1",
    ]

    t0 = time.perf_counter()
    proc = await asyncio.create_subprocess_exec(
        *cmd,
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    assert proc.stdin is not None and proc.stdout is not None

    async def _feeder() -> None:
        # 模擬分塊寫入 WAV
        pos = 0
        while pos < len(wav_bytes):
            proc.stdin.write(wav_bytes[pos : pos + 8192])
            await proc.stdin.drain()
            pos += 8192
        proc.stdin.close()

    feed_task = asyncio.create_task(_feeder())
    out = bytearray()
    ttfb_ms = -1.0
    while True:
        chunk = await proc.stdout.read(chunk_size)
        if not chunk:
            break
        if ttfb_ms < 0:
            ttfb_ms = (time.perf_counter() - t0) * 1000.0
        out.extend(chunk)
    await feed_task
    await proc.wait()
    total_ms = (time.perf_counter() - t0) * 1000.0
    return bytes(out), round(ttfb_ms, 2), round(total_ms, 2)


# =============================================================================
# 3. 零解碼 JPEG SOF 寬高解析 ＋ 安全 MJPEG 串流解析器（支援 EXIF 縮圖 & 防 OOM）
# =============================================================================
def parse_jpeg_dimensions_fast(jpeg_bytes: bytes) -> Tuple[int, int]:
    """直接解析 JPEG SOF0/SOF1/SOF2 標記取得 (width, height)，免全圖解碼、速度極快且不阻塞。"""
    n = len(jpeg_bytes)
    if n < 4 or jpeg_bytes[0] != 0xFF or jpeg_bytes[1] != 0xD8:
        raise ValueError("非合法 JPEG 標頭")
    i = 2
    sof_markers = {0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF}
    while i < n - 1:
        if jpeg_bytes[i] != 0xFF:
            i += 1
            continue
        while i < n and jpeg_bytes[i] == 0xFF:
            i += 1
        if i >= n:
            break
        marker = jpeg_bytes[i]
        i += 1
        if marker in (0xD8, 0xD9, 0x01) or (0xD0 <= marker <= 0xD7):
            continue
        if i + 2 > n:
            break
        seg_len = struct.unpack(">H", jpeg_bytes[i : i + 2])[0]
        if seg_len < 2 or i + seg_len > n:
            break
        if marker in sof_markers and seg_len >= 7:
            height, width = struct.unpack(">HH", jpeg_bytes[i + 3 : i + 7])
            return width, height
        if marker == 0xDA:  # Start of Scan 之後即為熵編碼資料
            break
        i += seg_len
    raise ValueError("JPEG 中找不到 SOF 寬高標記")


class SafeMJPEGParser:
    """
    安全 MJPEG 解析器：
    1. 嚴格沿著 JPEG segment 長度跳過 APP1/EXIF（不會被內嵌縮圖的 0xFFD9 提前截斷！）
    2. 單幀緩衝上限防 OOM（超過 max_frame_bytes 強制丟棄壞幀重置緩衝區）
    """

    def __init__(self, max_frame_bytes: int = 2 * 1024 * 1024) -> None:
        self.max_frame_bytes = max_frame_bytes
        self.buf = bytearray()
        self.dropped_oversize_count = 0

    def feed(self, chunk: bytes) -> List[bytes]:
        self.buf.extend(chunk)
        frames: List[bytes] = []
        while True:
            soi = self.buf.find(b"\xff\xd8")
            if soi == -1:
                if len(self.buf) > 65536:
                    self.buf.clear()
                break
            if soi > 0:
                del self.buf[:soi]

            end_pos = self._find_true_eoi(self.buf)
            if end_pos == -1:
                if len(self.buf) > self.max_frame_bytes:
                    self.buf.clear()
                    self.dropped_oversize_count += 1
                break

            frames.append(bytes(self.buf[:end_pos]))
            del self.buf[:end_pos]
        return frames

    @staticmethod
    def _find_true_eoi(data: bytearray) -> int:
        n = len(data)
        i = 2
        while i < n - 1:
            if data[i] != 0xFF:
                i += 1
                continue
            while i < n and data[i] == 0xFF:
                i += 1
            if i >= n:
                return -1
            marker = data[i]
            i += 1
            if marker == 0xD9:
                return i
            if marker in (0xD8, 0x01) or (0xD0 <= marker <= 0xD7):
                continue
            if marker == 0xDA:  # SOS: 進入掃描資料，尋找真正 EOI（略過 0xFF 0x00 位元組填充）
                while i < n - 1:
                    if data[i] == 0xFF:
                        nxt = data[i + 1]
                        if nxt == 0xD9:
                            return i + 2
                        if nxt == 0x00 or (0xD0 <= nxt <= 0xD7):
                            i += 2
                            continue
                    i += 1
                return -1
            if i + 2 > n:
                return -1
            seg_len = (data[i] << 8) | data[i + 1]
            if seg_len < 2:
                return -1
            if i + seg_len > n:
                return -1
            i += seg_len
        return -1


# =============================================================================
# 4. 雙層視覺畫面去重器（SHA-256 + 32x32 灰階 MAD + 保活心跳）
# =============================================================================
class FrameDeduplicator:
    """
    對比連續 iPhone 影格：
    - Layer 1: SHA-256 完全相同直接去重
    - Layer 2: 32x32 灰階降採樣平均絕對像素差 (MAD) < threshold（忽略 AirPlay 雜訊與微幅閃動）
    - Heartbeat: 超過 max_skip_sec 強制放行一幀維持 Gemini Live 上下文新鮮度
    """

    def __init__(self, mad_threshold: float = 1.8, max_skip_sec: float = 15.0) -> None:
        self.mad_threshold = mad_threshold
        self.max_skip_sec = max_skip_sec
        self._last_sha: str = ""
        self._last_thumb: Optional[Image.Image] = None
        self._last_sent_ts: float = 0.0

    def should_send(self, jpeg_bytes: bytes, now_ts: float) -> Tuple[bool, str, float]:
        sha = hashlib.sha256(jpeg_bytes).hexdigest()[:16]
        if self._last_sent_ts > 0 and (now_ts - self._last_sent_ts) >= self.max_skip_sec:
            self._update_state(sha, jpeg_bytes, now_ts)
            return True, "heartbeat", 0.0

        if sha == self._last_sha:
            return False, "exact_sha_dup", 0.0

        with Image.open(io.BytesIO(jpeg_bytes)) as im:
            thumb = im.convert("L").resize((32, 32), Image.Resampling.BILINEAR)

        if self._last_thumb is None:
            self._last_sha = sha
            self._last_thumb = thumb
            self._last_sent_ts = now_ts
            return True, "first_frame", 255.0

        diff = ImageChops.difference(self._last_thumb, thumb)
        mad = float(ImageStat.Stat(diff).mean[0])
        if mad < self.mad_threshold:
            return False, "perceptual_dup", round(mad, 3)

        self._last_sha = sha
        self._last_thumb = thumb
        self._last_sent_ts = now_ts
        return True, "changed", round(mad, 3)

    def _update_state(self, sha: str, jpeg_bytes: bytes, now_ts: float) -> None:
        self._last_sha = sha
        with Image.open(io.BytesIO(jpeg_bytes)) as im:
            self._last_thumb = im.convert("L").resize((32, 32), Image.Resampling.BILINEAR)
        self._last_sent_ts = now_ts


# =============================================================================
# 5. 非阻塞 IPhoneBridge 包裝器（卸載 Pillow 到工作執行緒 + 保留原圖解析度防座標偏移）
# =============================================================================
@dataclass
class ExtendedScreenFrame:
    jpeg_bytes: bytes
    width: int
    height: int
    orig_width: int
    orig_height: int
    timestamp: float
    source: str
    sha256: str = ""

    def __post_init__(self) -> None:
        if not self.sha256:
            self.sha256 = hashlib.sha256(self.jpeg_bytes).hexdigest()[:16]


class NonBlockingIPhoneBridge(IPhoneBridge):
    """將 Pillow 繪圖、縮放與上傳轉碼全部移出事件迴圈，並加上 TTL 與 (sha256, max_width) 單幀快取。"""

    def __init__(self, config: AppConfig) -> None:
        super().__init__(config)
        self._which_cache: Tuple[float, Optional[str]] = (0.0, self._esp32agent_path)
        self._render_cache: Dict[Tuple[str, Optional[int], Any], ScreenFrame] = {}

    @property
    def esp32agent_installed(self) -> bool:
        now = time.monotonic()
        if now - self._which_cache[0] > 30.0:
            self._esp32agent_path = shutil.which(self.config.esp32agent_bin)
            self._which_cache = (now, self._esp32agent_path)
        return self._which_cache[1] is not None

    async def set_uploaded_screenshot_async(self, raw_image_bytes: bytes) -> ScreenFrame:
        self._render_cache.clear()
        return await asyncio.to_thread(self.set_uploaded_screenshot, raw_image_bytes)

    async def capture_screenshot(self, max_width: Optional[int] = None, force_fresh: bool = True) -> ScreenFrame:
        if self._mode == "mock":
            base_key = self._uploaded_frame.sha256 if self._uploaded_frame is not None else "synthetic"
            cache_key = (base_key, max_width, self._mock_state.get("last_point"))
            if not force_fresh and cache_key in self._render_cache:
                return self._render_cache[cache_key]

            def _render_and_resize() -> ScreenFrame:
                frame = self._render_mock_iphone_frame()
                return self._resize_frame_if_needed(frame, max_width)

            frame = await asyncio.to_thread(_render_and_resize)
            self._latest_frame = frame
            if len(self._render_cache) > 16:
                self._render_cache.clear()
            self._render_cache[cache_key] = frame
            return frame
        return await super().capture_screenshot(max_width=max_width, force_fresh=force_fresh)

    async def capture_for_vision(self, model_max_width: int = 540, quality: int = 72) -> ExtendedScreenFrame:
        """回傳縮圖給模型省 Token，同時精確保留原圖解析度 orig_width/orig_height 供點擊換算。"""
        base_frame = await self.capture_screenshot(max_width=None, force_fresh=True)

        def _downscale() -> ExtendedScreenFrame:
            if base_frame.width <= model_max_width:
                return ExtendedScreenFrame(
                    jpeg_bytes=base_frame.jpeg_bytes,
                    width=base_frame.width,
                    height=base_frame.height,
                    orig_width=base_frame.width,
                    orig_height=base_frame.height,
                    timestamp=base_frame.timestamp,
                    source=base_frame.source,
                )
            with Image.open(io.BytesIO(base_frame.jpeg_bytes)) as im:
                ratio = model_max_width / float(base_frame.width)
                new_h = max(1, int(base_frame.height * ratio))
                resized = im.convert("RGB").resize((model_max_width, new_h), Image.Resampling.BILINEAR)
                out = io.BytesIO()
                resized.save(out, format="JPEG", quality=quality)
                return ExtendedScreenFrame(
                    jpeg_bytes=out.getvalue(),
                    width=model_max_width,
                    height=new_h,
                    orig_width=base_frame.width,
                    orig_height=base_frame.height,
                    timestamp=base_frame.timestamp,
                    source=base_frame.source,
                )

        return await asyncio.to_thread(_downscale)

    def _run_cli_sync_redacted(
        self,
        *args: str,
        timeout: float = 15.0,
        redact_arg_indices: Tuple[int, ...] = (),
    ) -> Tuple[bool, bytes, str]:
        """執行外部 CLI，於逾時或錯誤日誌中自動遮罩敏感引數（如 Wi-Fi 密碼），杜絕 M-03 明文洩漏。"""
        cmd = self.build_cli_command(*args)
        safe_args = [
            "***" if idx in redact_arg_indices else a
            for idx, a in enumerate(args)
        ]
        safe_cmd = self.build_cli_command(*safe_args)
        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                timeout=timeout,
                check=False,
            )
        except FileNotFoundError:
            return False, b"", "本機尚未安裝 esp32agent"
        except subprocess.TimeoutExpired:
            return False, b"", f"指令逾時（>{timeout}s）：{' '.join(safe_cmd)}"
        except Exception as exc:
            return False, b"", f"執行 esp32agent 失敗：{exc}"

        stderr_text = proc.stderr.decode("utf-8", errors="replace").strip()
        if proc.returncode != 0:
            stdout_text = proc.stdout.decode("utf-8", errors="replace").strip()
            detail = stdout_text or stderr_text or f"exit code {proc.returncode}"
            return False, proc.stdout, detail
        return True, proc.stdout, stderr_text

    async def join_wifi(self, ssid: str, password: str) -> ActionResult:
        """安全版 join_wifi：逾時或錯誤訊息皆對密碼引數（index=3）做遮罩保護。"""
        if self._mode == "mock":
            return await super().join_wifi(ssid, password)
        ok, out, err = await asyncio.to_thread(
            self._run_cli_sync_redacted,
            "net", "join", ssid, password,
            timeout=30.0,
            redact_arg_indices=(3,),
        )
        raw = out.decode("utf-8", errors="replace").strip() or err
        return ActionResult(
            ok=ok,
            command=self.build_cli_command("net", "join", ssid, "***"),
            message=f"已切換 Wi-Fi：{ssid}" if ok else raw,
            raw_output=raw,
        )


# =============================================================================
# 6. 語音安全閘門精準判定 ＋ 強化高風險動作偵測
# =============================================================================
REJECT_PHRASES = (
    "取消", "不要", "別", "拒絕", "停止", "停下來", "算了", "先不要", "不好", "不行", "不對",
    "別按", "別付", "不要執行", "不要付款", "取消確認", "不確認", "不同意",
    "cancel", "reject", "deny", "stop", "abort", "don't", "do not", "not ok", "no",
)
QUERY_PHRASES = (
    "好了嗎", "做好了沒", "完成了嗎", "好了沒", "進度", "怎麼樣", "現在呢", "什麼狀況", "status", "done yet", "?", "？",
)
EXPLICIT_APPROVE_PHRASES = (
    "確認放行", "同意放行", "確認執行", "同意執行", "確定執行", "確定付款", "確認付款",
    "准許", "放行這一步", "我確認", "approve", "confirm proceed", "yes approve", "confirm",
)

EXTENDED_DANGEROUS_KEYWORDS = tuple(
    set(DANGEROUS_ACTION_KEYWORDS)
    | {
        "送出訂單", "立即支付", "確認交易", "交易", "轉出", "扣款", "apple pay", "face id",
        "buy now", "confirm payment", "send money", "place order", "submit order", "unsubscribe",
    }
)
READONLY_SAFE_ACTIONS = {"done", "wait", "ask_user", "home"}


def parse_voice_safety_intent(user_text: str) -> str:
    """
    回傳 "reject" | "approve" | "query" | "unknown"。
    防禦鐵律：
    1. 任何否定或拒絕詞優先判定為 reject（杜絕「不好，取消」「不要執行」誤放行！）
    2. 疑問／進度查詢句（「好了嗎？」「做好了沒？」）絕不誤放行，回傳 query 以提醒待確認！
    3. 必須明確講出雙字以上放行口令才回傳 approve（禁止單字「好」誤放行）。
    """
    low = re.sub(r"\s+", " ", (user_text or "").strip().lower())
    if not low:
        return "unknown"

    # 1) 拒絕優先（含完整英文詞界檢查避免 "now"/"know" 誤中 "no"）
    for kw in REJECT_PHRASES:
        if kw.isascii():
            if re.search(rf"\b{re.escape(kw)}\b", low):
                return "reject"
        elif kw in low:
            return "reject"

    # 2) 詢問進度（例如「好了嗎？」包含「好」字！）絕不可放行
    for kw in QUERY_PHRASES:
        if kw in low:
            return "query"

    # 3) 明確放行口令
    for kw in EXPLICIT_APPROVE_PHRASES:
        if kw.isascii():
            if re.search(rf"\b{re.escape(kw)}\b", low):
                return "approve"
        elif kw in low:
            return "approve"

    return "unknown"


def is_dangerous_action_v2(decision: Dict[str, Any]) -> bool:
    """區分唯讀/跳離動作與實際觸發動作，英文關鍵字加詞邊界避免 display/replay/preset 誤攔，並補齊高風險詞彙。"""
    if decision.get("requires_confirmation") is True:
        return True
    action = str(decision.get("action", "")).lower()
    if action in READONLY_SAFE_ACTIONS:
        return False
    blob = " ".join(str(decision.get(k, "") or "") for k in ("reason", "text")).lower()
    for kw in EXTENDED_DANGEROUS_KEYWORDS:
        kw_low = kw.lower()
        if kw_low.isascii():
            if re.search(rf"\b{re.escape(kw_low)}\b", blob):
                return True
        elif kw_low in blob:
            return True
    return False


def safe_norm_to_pixel(x_val: Any, y_val: Any, width: int, height: int) -> Optional[Tuple[int, int]]:
    """防呆座標換算：處理模型回傳 x/y 為 None 或非數值時不炸 TypeError（對應 H-07）。"""
    if x_val is None or y_val is None:
        return None
    try:
        return norm_to_pixel(int(round(float(x_val))), int(round(float(y_val))), width, height)
    except (TypeError, ValueError):
        return None


# =============================================================================
# 7. 高韌性單軌互斥 Vision Agent（鎖保護 + 獨立取消 + 早停 + 單步升級回落 + 自適應 --aim + 重試）
# =============================================================================
class OptimizedVisionAgent(DualModelVisionAgent):
    """
    修正 DualModelVisionAgent 的核心問題：
    1. asyncio.Lock 單軌執行保護，併發語音指令不會同時搶控同一支 iPhone（C-04）。
    2. 每個任務持有獨立 cancel_event，不會被其他任務重設 _cancel_flag 或提早清掉 _running（C-04）。
    3. 所有模型呼叫（含 escalate 與 fallback）統一走 _call_with_retry，支援 429/503/timeout 退避重試與容錯 JSON（H-04/H-07）。
    4. 連續停滯早停（M-01）、單步升級推進後自動回落 fast（H-07）、x:null 座標防呆（H-07）、自適應 --aim（HW-09）與安全閘門 v2（M-02）。
    """

    def __init__(
        self,
        config: AppConfig,
        bridge: IPhoneBridge,
        client_factory: Optional[Callable[[str], Any]] = None,
        max_retries: int = 3,
        base_backoff_sec: float = 0.03,
        call_timeout_sec: float = 10.0,
        confirmation_timeout_sec: float = 120.0,
        max_consecutive_stalls: int = 4,
        step_delay_sec: float = 0.01,
    ) -> None:
        super().__init__(config, bridge, client_factory=client_factory)
        self._task_lock = asyncio.Lock()
        self._client_pool: Dict[str, Any] = {}
        self.max_retries = max_retries
        self.base_backoff_sec = base_backoff_sec
        self.call_timeout_sec = call_timeout_sec
        self.confirmation_timeout_sec = confirmation_timeout_sec
        self.max_consecutive_stalls = max_consecutive_stalls
        self.step_delay_sec = step_delay_sec
        self._active_cancel_event: Optional[asyncio.Event] = None
        self.retry_count_total = 0
        self.json_repaired_count = 0
        self.concurrent_reject_count = 0
        self.null_coord_guarded_count = 0

    def _get_client(self, api_key: str) -> Any:
        if api_key not in self._client_pool:
            self._client_pool[api_key] = self._client_factory(api_key)
        return self._client_pool[api_key]

    def request_stop(self) -> None:
        super().request_stop()
        if self._active_cancel_event is not None:
            self._active_cancel_event.set()

    def _call_vision_model_sync(
        self,
        api_key: str,
        model_id: str,
        frame: ScreenFrame,
        prompt: str,
        thinking_level: str = "low",
    ) -> Dict[str, Any]:
        client = self._get_client(api_key)
        b64_img = base64.b64encode(frame.jpeg_bytes).decode("utf-8")
        interaction = client.interactions.create(
            model=model_id,
            system_instruction="VISION_SYSTEM_INSTRUCTION",
            input=[
                {"type": "text", "text": prompt},
                {"type": "image", "data": b64_img, "mime_type": "image/jpeg"},
            ],
            generation_config={"thinking_level": thinking_level},
        )
        raw_text = (getattr(interaction, "output_text", None) or "").strip()
        try:
            return json.loads(raw_text)
        except json.JSONDecodeError:
            parsed = safe_parse_json(raw_text)
            self.json_repaired_count += 1
            return parsed

    async def _call_with_retry(
        self,
        api_key: str,
        model_id: str,
        frame: ScreenFrame,
        prompt: str,
        thinking_level: str,
    ) -> Dict[str, Any]:
        last_exc: Optional[Exception] = None
        for attempt in range(self.max_retries):
            try:
                return await asyncio.wait_for(
                    asyncio.to_thread(self._call_vision_model_sync, api_key, model_id, frame, prompt, thinking_level),
                    timeout=self.call_timeout_sec,
                )
            except Exception as exc:
                last_exc = exc
                msg = str(exc).lower()
                retryable = isinstance(exc, asyncio.TimeoutError) or any(
                    tok in msg for tok in ("429", "503", "500", "rate", "timeout", "unavailable", "temporarily")
                )
                if attempt + 1 < self.max_retries and retryable:
                    self.retry_count_total += 1
                    await asyncio.sleep(self.base_backoff_sec * (2 ** attempt))
                    continue
                break
        assert last_exc is not None
        raise last_exc

    async def run_task(
        self,
        goal: str,
        api_key: Optional[str] = None,
        prefer_smart: bool = False,
        max_steps: Optional[int] = None,
        on_event: Optional[Callable[[Dict[str, Any]], Awaitable[None]]] = None,
        reject_if_busy: bool = True,
    ) -> AgentRunResult:
        key = api_key or self.config.gemini_api_key
        if not key:
            return AgentRunResult(ok=False, goal=goal, final_reply="尚未設定 GEMINI_API_KEY。", stopped_reason="no_key")

        if reject_if_busy and self._task_lock.locked():
            self.concurrent_reject_count += 1
            return AgentRunResult(
                ok=False,
                goal=goal,
                final_reply="目前正在執行上一個 iPhone 任務，請等完成或先說『停止操作』再下新指令。",
                stopped_reason="busy_rejected",
            )

        async with self._task_lock:
            cancel_event = asyncio.Event()
            self._active_cancel_event = cancel_event
            self._cancel_flag = False
            self._running = True
            limit = max(1, min(30, max_steps or self.config.agent_max_steps))
            steps: List[AgentStepLog] = []
            models_used: List[str] = []
            history_notes: List[str] = []
            last_hash = ""
            stalls = 0
            smart_unavailable = False

            try:
                for step_idx in range(1, limit + 1):
                    if cancel_event.is_set() or self._cancel_flag:
                        return AgentRunResult(
                            ok=False, goal=goal, final_reply="已停止操作 iPhone。",
                            steps=steps, models_used=models_used, stopped_reason="cancelled",
                        )

                    frame = await self.bridge.capture_screenshot(force_fresh=True)
                    if last_hash and frame.sha256 == last_hash:
                        stalls += 1
                    else:
                        stalls = 0
                    last_hash = frame.sha256

                    # M-01 連續停滯早停保護：畫面連續未變化達上限即自動止損，避免白燒 API 費用
                    if stalls >= self.max_consecutive_stalls:
                        return AgentRunResult(
                            ok=False,
                            goal=goal,
                            final_reply=f"畫面已連續 {stalls} 步無變化，自動早停以節省額度並請主人檢視。",
                            steps=steps,
                            models_used=models_used,
                            stopped_reason="stalled_early_stop",
                        )

                    # H-07 單步升級回落：不再永久鎖死 escalated=True，畫面順利推進 (stalls==0) 時自動回落 fast_model！
                    use_smart_now = (not smart_unavailable) and (
                        prefer_smart or stalls >= self.config.agent_escalate_after_stalls
                    )
                    model_id = self.config.gemini_smart_model if use_smart_now else self.config.gemini_fast_model
                    thinking = "medium" if model_id == self.config.gemini_smart_model else "low"
                    if model_id not in models_used:
                        models_used.append(model_id)

                    prompt = f"目標：{goal}\n步數：{step_idx}/{limit}\n停滯次數：{stalls}"

                    # 帶重試與雙向降級
                    try:
                        decision = await self._call_with_retry(key, model_id, frame, prompt, thinking)
                    except Exception as exc:
                        if model_id == self.config.gemini_smart_model:
                            smart_unavailable = True
                        fallback = self.config.gemini_fast_model if model_id != self.config.gemini_fast_model else self.config.gemini_smart_model
                        try:
                            if fallback not in models_used:
                                models_used.append(fallback)
                            decision = await self._call_with_retry(key, fallback, frame, prompt, "low")
                            model_id = fallback
                        except Exception as exc2:
                            return AgentRunResult(
                                ok=False, goal=goal, final_reply=f"視覺模型降級後仍失敗：{exc2}",
                                steps=steps, models_used=models_used, stopped_reason="model_error",
                            )

                    # 單步主動升級：僅本步升級至旗艦模型，不永久鎖死後續步驟
                    if decision.get("escalate_to_smart") and model_id != self.config.gemini_smart_model and not smart_unavailable:
                        smart_id = self.config.gemini_smart_model
                        try:
                            if smart_id not in models_used:
                                models_used.append(smart_id)
                            decision = await self._call_with_retry(key, smart_id, frame, prompt, "medium")
                            model_id = smart_id
                        except Exception:
                            # 升級失敗（如免費 Key 遇 403）時安全標記並沿用原本 fast 決策，不炸掉任務！
                            smart_unavailable = True

                    action = str(decision.get("action", "wait")).lower()
                    reason = str(decision.get("reason", ""))
                    summary = str(decision.get("screen_summary", ""))

                    if action == "done":
                        final_reply = str(decision.get("final_reply") or reason or "任務已完成！")
                        steps.append(AgentStepLog(step_idx, model_id, summary, action, reason, True, final_reply))
                        return AgentRunResult(ok=True, goal=goal, final_reply=final_reply, steps=steps, models_used=models_used, stopped_reason="completed")

                    if self.config.safety_confirm_required and is_dangerous_action_v2(decision):
                        cid = uuid.uuid4().hex[:8]
                        pc = PendingConfirmation(cid, goal, step_idx, decision)
                        self._pending_confirmations[cid] = pc
                        try:
                            await asyncio.wait_for(pc.event.wait(), timeout=self.confirmation_timeout_sec)
                        except asyncio.TimeoutError:
                            pc.approved = False
                        finally:
                            self._pending_confirmations.pop(cid, None)
                        if not pc.approved:
                            msg = f"安全閘門已攔截高風險動作（{reason}）。"
                            steps.append(AgentStepLog(step_idx, model_id, summary, action, reason, False, msg, safety_paused=True))
                            return AgentRunResult(ok=False, goal=goal, final_reply=msg, steps=steps, models_used=models_used, stopped_reason="safety_rejected")

                    px_pt = None
                    if action == "tap":
                        orig_w = getattr(frame, "orig_width", frame.width)
                        orig_h = getattr(frame, "orig_height", frame.height)
                        mapped = safe_norm_to_pixel(decision.get("x"), decision.get("y"), orig_w, orig_h)
                        if mapped is None:
                            self.null_coord_guarded_count += 1
                            res = ActionResult(ok=False, command=["guard", "tap"], message="座標缺失（x/y 為空或非數值），請重新定位後再點擊")
                        else:
                            px, py = mapped
                            px_pt = (px, py)
                            # HW-09 自適應 --aim：順暢高信心免 --aim 提速，停滯或低信心 (<0.75) 才開啟視覺微調！
                            conf = decision.get("confidence")
                            conf_val = float(conf) if isinstance(conf, (int, float)) else 1.0
                            use_aim = (stalls >= 1) or (conf_val < 0.75)
                            res = await self.bridge.tap(px, py, aim=use_aim)
                    elif action == "type":
                        res = await self.bridge.type_text(str(decision.get("text", "")))
                    else:
                        res = ActionResult(ok=True, command=[action], message=f"執行 {action}")

                    steps.append(AgentStepLog(step_idx, model_id, summary, action, reason, res.ok, res.message, px_pt))
                    history_notes.append(f"{step_idx}:{action}:{res.message}")
                    if self.step_delay_sec > 0:
                        await asyncio.sleep(self.step_delay_sec)

                return AgentRunResult(ok=False, goal=goal, final_reply="已達步數上限", steps=steps, models_used=models_used, stopped_reason="max_steps")
            finally:
                self._running = False
                self._active_cancel_event = None


# =============================================================================
# 8. 優化版 Box3Gateway（Client 複用 + Inline STT + 防誤放行語音閘門 + 容錯 JSON）
# =============================================================================
class OptimizedBox3Gateway:
    """優化版 BOX-3 OpenAI 相容閘道（用於與原版 Box3GeminiGateway 做公平 A/B 實測）。"""

    def __init__(
        self,
        config: AppConfig,
        bridge: IPhoneBridge,
        agent: OptimizedVisionAgent,
        client_factory: Callable[[str], Any],
        inline_wait_sec: float = 4.0,
    ) -> None:
        self.config = config
        self.bridge = bridge
        self.agent = agent
        self._client_factory = client_factory
        self._client_pool: Dict[str, Any] = {}
        self.inline_wait_sec = inline_wait_sec
        self._bg_task: Optional[asyncio.Task[AgentRunResult]] = None
        self._last_task_summary: str = ""

    def _get_client(self, api_key: str) -> Any:
        if api_key not in self._client_pool:
            self._client_pool[api_key] = self._client_factory(api_key)
        return self._client_pool[api_key]

    def _transcribe_inline_sync(self, api_key: str, audio_bytes: bytes, filename: str = "audio.wav") -> str:
        """短錄音直接以記憶體 inline base64 送 fast/STT 模型，省掉磁碟暫存檔 + Files API 上傳刪除雙趟 RTT。"""
        client = self._get_client(api_key)
        mime_type = "audio/wav" if filename.lower().endswith(".wav") else "audio/mpeg"
        b64 = base64.b64encode(audio_bytes).decode("utf-8")
        res = client.interactions.create(
            model=self.config.gemini_fast_model,
            input=[
                {"type": "text", "text": "精準轉寫為臺灣繁體中文"},
                {"type": "audio", "data": b64, "mime_type": mime_type},
            ],
        )
        return (getattr(res, "output_text", None) or "").strip()

    async def handle_audio_transcription(self, audio_bytes: bytes, filename: str, api_key: str) -> Dict[str, str]:
        text = await asyncio.to_thread(self._transcribe_inline_sync, api_key, audio_bytes, filename)
        return {"text": text}

    def try_handle_voice_safety_command(self, user_text: str) -> Optional[str]:
        pending = self.agent.list_pending_confirmations()
        if not pending:
            return None
        p0 = pending[0]
        cid = p0["confirmation_id"]
        intent = parse_voice_safety_intent(user_text)
        if intent == "reject":
            self.agent.resolve_confirmation(cid, approved=False)
            return "沒問題，已經幫你攔截並取消這一步高風險操作。"
        if intent == "approve":
            self.agent.resolve_confirmation(cid, approved=True)
            return "已收到明確放行口令，繼續幫你完成這一步。"
        if intent == "query":
            return f"目前任務正停在安全確認（{p0.get('reason', '高風險動作')}），請明確說『確認放行』或『取消』。"
        return f"目前有一筆高風險動作待你決定（{p0.get('reason', '高風險動作')}），請說『確認放行』或『取消』。"

    def _route_and_answer_sync(self, api_key: str, user_text: str, frame_b64: Optional[str]) -> Dict[str, Any]:
        client = self._get_client(api_key)
        inputs: List[Dict[str, Any]] = [{"type": "text", "text": user_text}]
        if frame_b64:
            inputs.append({"type": "image", "data": frame_b64, "mime_type": "image/jpeg"})
        interaction = client.interactions.create(
            model=self.config.gemini_fast_model,
            input=inputs,
            generation_config={"thinking_level": "low"},
        )
        raw = (getattr(interaction, "output_text", None) or "").strip()
        try:
            return safe_parse_json(raw)
        except Exception:
            # 容錯降級：即使模型沒輸出合法 JSON，也安全當成直接口語回覆，絕不讓 BOX-3 爆 500
            return {"needs_iphone_control": False, "direct_reply": raw or "我收到你的訊息了。"}

    @staticmethod
    def _wrap_openai_chat_with_usage(reply_text: str, model_used: str, prompt_text: str = "") -> Dict[str, Any]:
        """完全相容樂鑫 OpenAI.c:602-611，必回傳標準 usage.total_tokens（守住 HW-01）。"""
        pt = max(1, len(prompt_text))
        ct = max(1, len(reply_text))
        return {
            "id": f"chatcmpl-{uuid.uuid4().hex[:12]}",
            "object": "chat.completion",
            "created": int(time.time()),
            "model": model_used,
            "choices": [
                {
                    "index": 0,
                    "message": {"role": "assistant", "content": reply_text},
                    "finish_reason": "stop",
                }
            ],
            "usage": {
                "prompt_tokens": pt,
                "completion_tokens": ct,
                "total_tokens": pt + ct,
            },
        }

    async def handle_chat_completion(self, messages: List[Dict[str, Any]], api_key: str) -> Dict[str, Any]:
        user_text = ""
        for msg in reversed(messages):
            if msg.get("role") == "user":
                user_text = str(msg.get("content", "")).strip()
                break

        safety_reply = self.try_handle_voice_safety_command(user_text)
        if safety_reply is not None:
            return self._wrap_openai_chat_with_usage(safety_reply, "safety-gate-v2", user_text)

        frame = await self.bridge.capture_screenshot(max_width=540, force_fresh=False)
        frame_b64 = await asyncio.to_thread(lambda b: base64.b64encode(b).decode("utf-8"), frame.jpeg_bytes)
        routed = await asyncio.to_thread(self._route_and_answer_sync, api_key, user_text, frame_b64)

        if routed.get("needs_iphone_control"):
            if self.agent.is_running:
                return self._wrap_openai_chat_with_usage(
                    "上一個手機操作還在進行中，請先等它完成或說『停止操作』。",
                    "busy-guard",
                    user_text,
                )
            goal = str(routed.get("goal") or user_text)
            task = asyncio.create_task(self.agent.run_task(goal=goal, api_key=api_key))
            self._bg_task = task
            done, _ = await asyncio.wait({task}, timeout=self.inline_wait_sec)
            if task in done:
                reply = clean_text_for_box3_speech(task.result().final_reply)
            else:
                reply = clean_text_for_box3_speech(f"好的，我已經在背景幫你操作 iPhone：{goal}。")
        else:
            reply = clean_text_for_box3_speech(str(routed.get("direct_reply") or "好的。"))

        return self._wrap_openai_chat_with_usage(reply, self.config.gemini_fast_model, user_text)

    async def handle_audio_speech(self, text: str, api_key: str) -> bytes:
        def _tts() -> bytes:
            client = self._get_client(api_key)
            inter = client.interactions.create(
                model=self.config.gemini_tts_model,
                input=clean_text_for_box3_speech(text),
                response_format={"type": "audio"},
            )
            raw = inter.output_audio.data
            return base64.b64decode(raw) if isinstance(raw, str) else bytes(raw)

        wav_bytes = await asyncio.to_thread(_tts)
        return await convert_wav_to_mp3_optimized_async(wav_bytes, sample_rate=16000, bitrate="32k", strip_metadata=True)


# =============================================================================
# 9. 具備 GoAway 自動續傳重連與緩衝佇列的 Live Bridge 原型
# =============================================================================
class ResilientLiveVoiceVisionBridge:
    """
    針對原版 LiveVoiceVisionBridge 缺少重連迴圈與斷線掉包問題的優化原型：
    1. 收到 GoAway 或網路異常時，自動以最新 _resume_handle 指數退避重連（不中斷使用者通話）。
    2. 斷線重連期間，暫存待回報的 tool_response 與近期 PCM 音訊分包，連線恢復後立刻補送。
    3. 搭配 FrameDeduplicator，靜止畫面不重複推送省頻寬與 Live Vision Token。
    """

    def __init__(
        self,
        connector: Callable[[Optional[str]], Any],
        max_reconnects: int = 5,
        backoff_base_sec: float = 0.02,
    ) -> None:
        self._connector = connector
        self.max_reconnects = max_reconnects
        self.backoff_base_sec = backoff_base_sec
        self._stop_event = asyncio.Event()
        self._resume_handle: Optional[str] = None
        self._session: Any = None
        self._pending_audio: deque[bytes] = deque(maxlen=40)
        self._pending_tool_responses: deque[Dict[str, Any]] = deque(maxlen=20)
        self.reconnect_count = 0
        self.audio_chunks_sent = 0
        self.audio_chunks_buffered = 0
        self.tool_responses_delivered = 0
        self.handles_used: List[Optional[str]] = []

    async def send_pcm16k(self, pcm_bytes: bytes) -> None:
        if self._session is not None:
            try:
                await self._session.send_realtime_input(audio=pcm_bytes)
                self.audio_chunks_sent += 1
                return
            except Exception:
                pass
        self._pending_audio.append(pcm_bytes)
        self.audio_chunks_buffered += 1

    async def enqueue_tool_response(self, payload: Dict[str, Any]) -> None:
        if self._session is not None:
            try:
                await self._session.send_tool_response(payload)
                self.tool_responses_delivered += 1
                return
            except Exception:
                pass
        self._pending_tool_responses.append(payload)

    async def _flush_pending(self, session: Any) -> None:
        while self._pending_tool_responses:
            item = self._pending_tool_responses[0]
            await session.send_tool_response(item)
            self._pending_tool_responses.popleft()
            self.tool_responses_delivered += 1
        while self._pending_audio:
            chunk = self._pending_audio[0]
            await session.send_realtime_input(audio=chunk)
            self._pending_audio.popleft()
            self.audio_chunks_sent += 1

    async def run(self) -> None:
        attempt = 0
        while not self._stop_event.is_set() and attempt <= self.max_reconnects:
            self.handles_used.append(self._resume_handle)
            try:
                async with self._connector(self._resume_handle) as session:
                    self._session = session
                    await self._flush_pending(session)
                    go_away_seen = False
                    async for resp in session.receive():
                        if self._stop_event.is_set():
                            break
                        resumption = getattr(resp, "session_resumption_update", None)
                        if resumption and getattr(resumption, "new_handle", None):
                            self._resume_handle = resumption.new_handle
                        if getattr(resp, "go_away", None):
                            go_away_seen = True
                    self._session = None
                    if self._stop_event.is_set():
                        break
                    if go_away_seen:
                        self.reconnect_count += 1
                        attempt += 1
                        await asyncio.sleep(self.backoff_base_sec)
                        continue
                    break
            except Exception:
                self._session = None
                if self._stop_event.is_set():
                    break
                self.reconnect_count += 1
                attempt += 1
                await asyncio.sleep(self.backoff_base_sec * (2 ** min(attempt - 1, 3)))

    def stop(self) -> None:
        self._stop_event.set()
