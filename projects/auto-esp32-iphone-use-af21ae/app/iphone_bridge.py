"""Seeed XIAO ESP32S3 橋接器（透過原專案 esp32agent CLI 與即時畫面串流，並內建無硬體模擬模式）。"""

from __future__ import annotations

import asyncio
import hashlib
import io
import json
import shutil
import subprocess
import time
from pathlib import Path
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image, ImageDraw

from app.config import AppConfig


@dataclass
class ScreenFrame:
    jpeg_bytes: bytes
    width: int
    height: int
    timestamp: float
    source: str  # "esp32agent-mjpeg" | "esp32agent-screenshot" | "mock" | "uploaded"
    sha256: str = ""

    def __post_init__(self) -> None:
        if not self.sha256:
            self.sha256 = hashlib.sha256(self.jpeg_bytes).hexdigest()[:16]


@dataclass
class ActionResult:
    ok: bool
    command: List[str]
    message: str
    raw_output: str = ""


class IPhoneBridge:
    """
    透過原專案 onehumanbeing/esp32-iphone-agent 官方 esp32agent CLI 控制 Seeed XIAO ESP32S3。
    來源：https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/cli/README.md
    """

    def __init__(self, config: AppConfig) -> None:
        self.config = config
        self._esp32agent_path: Optional[str] = shutil.which(config.esp32agent_bin)
        self._mode: str = self._resolve_mode()
        self._latest_frame: Optional[ScreenFrame] = None
        self._uploaded_frame: Optional[ScreenFrame] = None
        self._mock_state: Dict[str, Any] = {
            "screen": "home",
            "last_action": "Ready (Mock iPhone - Waiting for Seeed XIAO)",
            "last_point": None,
            "typed_text": "",
            "history": [],
        }
        self._mjpeg_proc: Optional[asyncio.subprocess.Process] = None
        self._mjpeg_task: Optional[asyncio.Task[None]] = None
        self._stream_running: bool = False
        self._frame_lock = asyncio.Lock()

    def _resolve_mode(self) -> str:
        req = self.config.iphone_bridge_mode
        if req == "mock":
            return "mock"
        if req == "live":
            return "live"
        # auto 模式：本機有裝 esp32agent 才試著連實機，否則自動切模擬模式方便先測 AI
        return "live" if self._esp32agent_path else "mock"

    @property
    def mode(self) -> str:
        return self._mode

    @property
    def esp32agent_installed(self) -> bool:
        found = shutil.which(self.config.esp32agent_bin)
        if not found:
            local_bin = Path.home() / ".local" / "bin"
            for candidate_name in ("esp32agent.exe", "esp32agent"):
                cand = local_bin / candidate_name
                if cand.exists():
                    found = str(cand)
                    break
        self._esp32agent_path = found
        return self._esp32agent_path is not None

    def set_mode(self, mode: str) -> str:
        if mode not in ("auto", "live", "mock"):
            raise ValueError(f"不支援的模式：{mode}")
        self.config.iphone_bridge_mode = mode
        self._esp32agent_path = shutil.which(self.config.esp32agent_bin)
        self._mode = self._resolve_mode()
        return self._mode

    def build_cli_command(self, *args: str) -> List[str]:
        """組裝標準 esp32agent 指令，若設定了 ESP32AGENT_DEVICE 自動帶入 --device。"""
        exe = self._esp32agent_path or self.config.esp32agent_bin
        cmd = [exe]
        if self.config.esp32agent_device:
            cmd.extend(["--device", self.config.esp32agent_device])
        cmd.extend(args)
        return cmd

    def _run_cli_sync(self, *args: str, timeout: float = 15.0) -> Tuple[bool, bytes, str]:
        cmd = self.build_cli_command(*args)
        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                timeout=timeout,
                check=False,
            )
        except FileNotFoundError:
            return False, b"", "本機尚未安裝 esp32agent（請執行 INSTALL.bat 或改用模擬模式）"
        except subprocess.TimeoutExpired:
            return False, b"", f"指令逾時（>{timeout}s）：{' '.join(cmd)}"
        except Exception as exc:
            return False, b"", f"執行 esp32agent 失敗：{exc}"

        stderr_text = proc.stderr.decode("utf-8", errors="replace").strip()
        if proc.returncode != 0:
            stdout_text = proc.stdout.decode("utf-8", errors="replace").strip()
            detail = stdout_text or stderr_text or f"exit code {proc.returncode}"
            return False, proc.stdout, detail
        return True, proc.stdout, stderr_text

    async def get_device_info(self) -> Dict[str, Any]:
        """查詢 XIAO ESP32S3 連線狀態（ap 鏡像中、usb/ble、net 傳輸通道）。"""
        info: Dict[str, Any] = {
            "mode": self._mode,
            "esp32agent_installed": self.esp32agent_installed,
            "esp32agent_path": self._esp32agent_path or "",
            "stream_running": self._stream_running,
            "connected": self._mode == "mock",
            "detail": {},
        }
        if self._mode == "mock":
            info["detail"] = {
                "ap": True,
                "usb": "mock",
                "ble": "mock",
                "note": "目前為模擬模式，可上傳任意真實 iPhone 截圖測試 AI 看圖與點擊。",
            }
            return info

        ok, out, err = await asyncio.to_thread(self._run_cli_sync, "device", "info", timeout=8.0)
        if not ok:
            info["connected"] = False
            info["error"] = err
            return info

        text = out.decode("utf-8", errors="replace").strip()
        try:
            parsed = json.loads(text)
            info["connected"] = parsed.get("status") == "ok"
            info["detail"] = parsed.get("data", parsed)
        except json.JSONDecodeError:
            info["connected"] = True
            info["detail"] = {"raw": text}
        return info

    async def start_live_mjpeg_stream(self) -> bool:
        """
        啟動 esp32agent screencapture --format mjpeg 背景即時串流。
        將 XIAO ESP32S3 透過 Wi-Fi 收到的 AirPlay 畫面即時拆成最新 JPEG 畫面存進記憶體。
        """
        if self._mode != "live" or not self.esp32agent_installed:
            return False
        if self._stream_running and self._mjpeg_task and not self._mjpeg_task.done():
            return True

        self._stream_running = True
        self._mjpeg_task = asyncio.create_task(self._mjpeg_reader_loop())
        return True

    async def stop_live_mjpeg_stream(self) -> None:
        self._stream_running = False
        if self._mjpeg_proc and self._mjpeg_proc.returncode is None:
            try:
                self._mjpeg_proc.terminate()
            except ProcessLookupError:
                pass
        if self._mjpeg_task and not self._mjpeg_task.done():
            self._mjpeg_task.cancel()
            try:
                await self._mjpeg_task
            except asyncio.CancelledError:
                pass
        self._mjpeg_proc = None
        self._mjpeg_task = None

    async def _mjpeg_reader_loop(self) -> None:
        cmd = self.build_cli_command("screencapture", "--format", "mjpeg")
        try:
            self._mjpeg_proc = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            assert self._mjpeg_proc.stdout is not None
            buf = bytearray()
            while self._stream_running:
                chunk = await self._mjpeg_proc.stdout.read(16384)
                if not chunk:
                    break
                buf.extend(chunk)
                # 解析 MJPEG 連續影格（SOI: 0xFFD8, EOI: 0xFFD9）
                while True:
                    soi = buf.find(b"\xff\xd8")
                    if soi == -1:
                        if len(buf) > 131072:
                            buf.clear()
                        break
                    eoi = buf.find(b"\xff\xd9", soi + 2)
                    if eoi == -1:
                        if soi > 0:
                            del buf[:soi]
                        break
                    jpeg = bytes(buf[soi : eoi + 2])
                    del buf[: eoi + 2]
                    try:
                        with Image.open(io.BytesIO(jpeg)) as im:
                            w, h = im.size
                        async with self._frame_lock:
                            self._latest_frame = ScreenFrame(
                                jpeg_bytes=jpeg,
                                width=w,
                                height=h,
                                timestamp=time.time(),
                                source="esp32agent-mjpeg",
                            )
                    except Exception:
                        continue
        except asyncio.CancelledError:
            raise
        except Exception:
            pass
        finally:
            self._stream_running = False

    def set_uploaded_screenshot(self, raw_image_bytes: bytes) -> ScreenFrame:
        """讓使用者在硬體到貨前，直接上傳一張真實 iPhone 截圖測試 AI 辨識與點擊定位。"""
        with Image.open(io.BytesIO(raw_image_bytes)) as im:
            rgb = im.convert("RGB")
            w, h = rgb.size
            out = io.BytesIO()
            rgb.save(out, format="JPEG", quality=85)
            frame = ScreenFrame(
                jpeg_bytes=out.getvalue(),
                width=w,
                height=h,
                timestamp=time.time(),
                source="uploaded",
            )
        self._uploaded_frame = frame
        self._latest_frame = frame
        return frame

    def clear_uploaded_screenshot(self) -> None:
        self._uploaded_frame = None
        if self._latest_frame and self._latest_frame.source == "uploaded":
            self._latest_frame = None

    def _render_mock_iphone_frame(self) -> ScreenFrame:
        """產生一張逼真的模擬 iPhone 畫面（480x1040 直向），並標示最後一次 AI 點擊紅圈。"""
        if self._uploaded_frame is not None:
            base_im = Image.open(io.BytesIO(self._uploaded_frame.jpeg_bytes)).convert("RGB")
            w, h = base_im.size
            draw = ImageDraw.Draw(base_im)
            pt = self._mock_state.get("last_point")
            if pt:
                px, py = int(pt[0]), int(pt[1])
                r = max(16, w // 24)
                draw.ellipse((px - r, py - r, px + r, py + r), outline=(255, 65, 65), width=4)
                draw.line((px - r - 8, py, px + r + 8, py), fill=(255, 65, 65), width=2)
                draw.line((px, py - r - 8, px, py + r + 8), fill=(255, 65, 65), width=2)
            out = io.BytesIO()
            base_im.save(out, format="JPEG", quality=85)
            return ScreenFrame(
                jpeg_bytes=out.getvalue(),
                width=w,
                height=h,
                timestamp=time.time(),
                source="uploaded",
            )

        w, h = 480, 1040
        img = Image.new("RGB", (w, h), (15, 23, 42))
        draw = ImageDraw.Draw(img)

        # 狀態列與動態島
        draw.rounded_rectangle((155, 16, 325, 48), radius=16, fill=(2, 6, 23))
        now_str = time.strftime("%H:%M")
        draw.text((28, 22), now_str, fill=(248, 250, 252))
        draw.text((385, 22), "5G 96%", fill=(148, 163, 184))

        # 模擬通知卡片（方便實測「看我手機這筆帳單多少錢」）
        draw.rounded_rectangle((24, 80, 456, 220), radius=24, fill=(30, 41, 59), outline=(56, 189, 248), width=2)
        draw.text((44, 100), "iPhone Mock Screen (480x1040)", fill=(56, 189, 248))
        draw.text((44, 130), "Bank Alert: Card *8821 spent NT$ 1,280", fill=(248, 250, 252))
        draw.text((44, 160), "Merchant: Taipei Cafe | 2026-11-22", fill=(203, 213, 225))
        draw.text((44, 188), f"Screen: {self._mock_state['screen']}", fill=(134, 239, 172))

        # 模擬 App 圖示格子
        apps = [
            ("LINE", (34, 197, 94)),
            ("Notes", (250, 204, 21)),
            ("Settings", (148, 163, 184)),
            ("Weather", (56, 189, 248)),
            ("Wallet", (244, 114, 182)),
            ("Calendar", (248, 113, 113)),
            ("Safari", (96, 165, 250)),
            ("Maps", (74, 222, 128)),
        ]
        for idx, (label, color) in enumerate(apps):
            col = idx % 4
            row = idx // 4
            x0 = 36 + col * 106
            y0 = 270 + row * 126
            draw.rounded_rectangle((x0, y0, x0 + 82, y0 + 82), radius=20, fill=color)
            draw.text((x0 + 12, y0 + 90), label, fill=(226, 232, 240))

        # 底部操作狀態面板
        draw.rounded_rectangle((24, 760, 456, 940), radius=20, fill=(17, 24, 39), outline=(71, 85, 105), width=2)
        draw.text((40, 780), "Last Action:", fill=(148, 163, 184))
        draw.text((40, 808), str(self._mock_state["last_action"])[:48], fill=(248, 250, 252))
        if self._mock_state["typed_text"]:
            draw.text((40, 845), f"Typed: {self._mock_state['typed_text'][:36]}", fill=(253, 224, 71))

        # 底部 Home Bar
        draw.rounded_rectangle((160, 1012, 320, 1020), radius=4, fill=(203, 213, 225))

        # 畫出最後點擊紅圈
        pt = self._mock_state.get("last_point")
        if pt:
            px, py = int(pt[0]), int(pt[1])
            draw.ellipse((px - 18, py - 18, px + 18, py + 18), outline=(255, 65, 65), width=4)
            draw.line((px - 26, py, px + 26, py), fill=(255, 65, 65), width=2)
            draw.line((px, py - 26, px, py + 26), fill=(255, 65, 65), width=2)

        out = io.BytesIO()
        img.save(out, format="JPEG", quality=85)
        return ScreenFrame(
            jpeg_bytes=out.getvalue(),
            width=w,
            height=h,
            timestamp=time.time(),
            source="mock",
        )

    async def capture_screenshot(self, max_width: Optional[int] = None, force_fresh: bool = True) -> ScreenFrame:
        """
        取得最新一張 iPhone 螢幕畫面（JPEG），並將 Pillow 縮圖卸載至執行緒池＋快取避免阻塞事件迴圈。
        """
        if not hasattr(self, "_resize_cache"):
            self._resize_cache: Dict[Tuple[str, int], ScreenFrame] = {}

        async def _resize_cached(frame: ScreenFrame, mw: Optional[int]) -> ScreenFrame:
            if not mw or frame.width <= mw:
                return frame
            key = (frame.sha256, mw)
            cached = self._resize_cache.get(key)
            if cached is not None:
                return cached
            resized = await asyncio.to_thread(self._resize_frame_if_needed, frame, mw)
            if len(self._resize_cache) >= 32:
                self._resize_cache.pop(next(iter(self._resize_cache)))
            self._resize_cache[key] = resized
            return resized

        if self._mode == "mock":
            frame = await asyncio.to_thread(self._render_mock_iphone_frame)
            self._latest_frame = frame
            return await _resize_cached(frame, max_width)

        if not force_fresh and self._latest_frame and (time.time() - self._latest_frame.timestamp) < 2.0:
            return await _resize_cached(self._latest_frame, max_width)

        args = ["screenshot", "--format", "jpeg", "--quality", "80", "--output", "-"]
        if max_width:
            args.extend(["--max-size", str(max_width)])
        ok, out, err = await asyncio.to_thread(self._run_cli_sync, *args, timeout=15.0)
        if not ok or not out:
            if self._latest_frame is not None:
                return await _resize_cached(self._latest_frame, max_width)
            raise RuntimeError(f"無法從 Seeed XIAO ESP32S3 取得 iPhone 畫面：{err}")

        def _decode_size(raw: bytes) -> Tuple[int, int]:
            with Image.open(io.BytesIO(raw)) as im:
                return im.size

        w, h = await asyncio.to_thread(_decode_size, out)
        frame = ScreenFrame(
            jpeg_bytes=out,
            width=w,
            height=h,
            timestamp=time.time(),
            source="esp32agent-screenshot",
        )
        async with self._frame_lock:
            self._latest_frame = frame
        return await _resize_cached(frame, max_width)

    @staticmethod
    def _resize_frame_if_needed(frame: ScreenFrame, max_width: Optional[int]) -> ScreenFrame:
        if not max_width or frame.width <= max_width:
            return frame
        with Image.open(io.BytesIO(frame.jpeg_bytes)) as im:
            ratio = max_width / float(frame.width)
            new_h = max(1, int(frame.height * ratio))
            resized = im.convert("RGB").resize((max_width, new_h), Image.Resampling.LANCZOS)
            out = io.BytesIO()
            resized.save(out, format="JPEG", quality=78)
            return ScreenFrame(
                jpeg_bytes=out.getvalue(),
                width=max_width,
                height=new_h,
                timestamp=frame.timestamp,
                source=frame.source,
            )

    async def tap(self, x: int, y: int, aim: bool = True, count: int = 1) -> ActionResult:
        cmd_args = ["io", "tap", f"{x},{y}"]
        if aim:
            cmd_args.append("--aim")
        if count > 1:
            cmd_args.extend(["--count", str(count)])

        if self._mode == "mock":
            self._mock_state["last_point"] = (x, y)
            self._mock_state["last_action"] = f"tap ({x}, {y}) count={count}"
            self._mock_state["history"].append(self._mock_state["last_action"])
            return ActionResult(ok=True, command=["mock", *cmd_args], message=f"已模擬點擊 ({x}, {y})")

        ok, out, err = await asyncio.to_thread(self._run_cli_sync, *cmd_args, timeout=15.0)
        raw = out.decode("utf-8", errors="replace").strip() or err
        return ActionResult(
            ok=ok,
            command=self.build_cli_command(*cmd_args),
            message=f"已點擊 ({x}, {y})" if ok else f"點擊失敗：{raw}",
            raw_output=raw,
        )

    async def longpress(self, x: int, y: int, duration_ms: int = 800) -> ActionResult:
        cmd_args = ["io", "longpress", f"{x},{y}", "--duration", str(duration_ms)]
        if self._mode == "mock":
            self._mock_state["last_point"] = (x, y)
            self._mock_state["last_action"] = f"longpress ({x}, {y}) {duration_ms}ms"
            return ActionResult(ok=True, command=["mock", *cmd_args], message=f"已模擬長按 ({x}, {y})")
        ok, out, err = await asyncio.to_thread(self._run_cli_sync, *cmd_args, timeout=15.0)
        raw = out.decode("utf-8", errors="replace").strip() or err
        return ActionResult(ok=ok, command=self.build_cli_command(*cmd_args), message="長按完成" if ok else raw, raw_output=raw)

    async def swipe(self, x1: int, y1: int, x2: int, y2: int) -> ActionResult:
        cmd_args = ["io", "swipe", f"{x1},{y1},{x2},{y2}"]
        if self._mode == "mock":
            self._mock_state["last_point"] = (x2, y2)
            self._mock_state["last_action"] = f"swipe ({x1},{y1})->({x2},{y2})"
            return ActionResult(ok=True, command=["mock", *cmd_args], message=f"已模擬滑動 ({x1},{y1})→({x2},{y2})")
        ok, out, err = await asyncio.to_thread(self._run_cli_sync, *cmd_args, timeout=15.0)
        raw = out.decode("utf-8", errors="replace").strip() or err
        return ActionResult(ok=ok, command=self.build_cli_command(*cmd_args), message="滑動完成" if ok else raw, raw_output=raw)

    @staticmethod
    def _chinese_to_daqian_keys(text: str) -> Optional[str]:
        """利用 pypinyin 將臺灣繁體中文轉成 iPhone 繁體注音（大千鍵位）ASCII 按鍵序列。"""
        try:
            from pypinyin import Style, pinyin
        except ImportError:
            return None
        bopomofo_to_key = {
            "ㄅ": "1", "ㄆ": "q", "ㄇ": "a", "ㄈ": "z",
            "ㄉ": "2", "ㄊ": "w", "ㄋ": "s", "ㄌ": "x",
            "ㄍ": "e", "ㄎ": "d", "ㄏ": "c",
            "ㄐ": "r", "ㄑ": "f", "ㄒ": "v",
            "ㄓ": "5", "ㄔ": "t", "ㄕ": "g", "ㄖ": "b",
            "ㄗ": "y", "ㄘ": "h", "ㄙ": "n",
            "ㄧ": "u", "ㄨ": "j", "ㄩ": "m",
            "ㄚ": "8", "ㄛ": "i", "ㄜ": "k", "ㄝ": ",",
            "ㄞ": "9", "ㄟ": "o", "ㄠ": "l", "ㄡ": ".",
            "ㄢ": "0", "ㄣ": "p", "ㄤ": ";", "ㄥ": "/",
            "ㄦ": "-",
            "ˉ": " ", "ˊ": "6", "ˇ": "3", "ˋ": "4", "˙": "7",
        }
        out_parts: List[str] = []
        for ch in text:
            if ord(ch) <= 127:
                out_parts.append(ch)
                continue
            syls = pinyin(ch, style=Style.BOPOMOFO, heteronym=False)
            if not syls or not syls[0]:
                return None
            bopo = syls[0][0]
            keys = "".join(bopomofo_to_key.get(c, "") for c in bopo)
            if not keys:
                return None
            if bopo[-1] not in ("ˉ", "ˊ", "ˇ", "ˋ", "˙"):
                keys += " "
            out_parts.append(keys)
        return "".join(out_parts)

    async def type_text(self, text: str) -> ActionResult:
        # 若含中文，自動透過臺灣大千注音直譯器轉為 ASCII 鍵位；未安裝 pypinyin 時才退回提示
        send_text = text
        if any(ord(ch) > 127 for ch in text):
            translated = self._chinese_to_daqian_keys(text)
            if not translated:
                msg = "ESP32 硬體鍵盤僅支援英文／數字／拼音（ASCII），請確認已安裝 pypinyin 或改點畫面按鈕。"
                return ActionResult(ok=False, command=["guard", "io", "text"], message=msg, raw_output=msg)
            send_text = translated
        cmd_args = ["io", "text", send_text]
        if self._mode == "mock":
            self._mock_state["typed_text"] = send_text
            self._mock_state["last_action"] = f"type '{send_text}'"
            return ActionResult(ok=True, command=["mock", *cmd_args], message=f"已模擬輸入：{text}")
        ok, out, err = await asyncio.to_thread(self._run_cli_sync, *cmd_args, timeout=15.0)
        raw = out.decode("utf-8", errors="replace").strip() or err
        return ActionResult(ok=ok, command=self.build_cli_command(*cmd_args), message=f"已輸入：{text}" if ok else raw, raw_output=raw)

    async def press_keys(self, combo: str) -> ActionResult:
        cmd_args = ["io", "keys", combo]
        if self._mode == "mock":
            self._mock_state["last_action"] = f"keys {combo}"
            return ActionResult(ok=True, command=["mock", *cmd_args], message=f"已模擬按鍵：{combo}")
        ok, out, err = await asyncio.to_thread(self._run_cli_sync, *cmd_args, timeout=15.0)
        raw = out.decode("utf-8", errors="replace").strip() or err
        return ActionResult(ok=ok, command=self.build_cli_command(*cmd_args), message=f"已按鍵：{combo}" if ok else raw, raw_output=raw)

    async def press_home(self) -> ActionResult:
        cmd_args = ["io", "button", "HOME"]
        if self._mode == "mock":
            self._mock_state["screen"] = "home"
            self._mock_state["last_action"] = "button HOME"
            return ActionResult(ok=True, command=["mock", *cmd_args], message="已模擬回到主畫面")
        ok, out, err = await asyncio.to_thread(self._run_cli_sync, *cmd_args, timeout=15.0)
        raw = out.decode("utf-8", errors="replace").strip() or err
        return ActionResult(ok=ok, command=self.build_cli_command(*cmd_args), message="已回主畫面" if ok else raw, raw_output=raw)

    async def calibrate(self) -> ActionResult:
        cmd_args = ["calibrate"]
        if self._mode == "mock":
            self._mock_state["last_action"] = "calibrated (mock)"
            return ActionResult(ok=True, command=["mock", *cmd_args], message="模擬游標校正完成")
        ok, out, err = await asyncio.to_thread(self._run_cli_sync, *cmd_args, timeout=30.0)
        raw = out.decode("utf-8", errors="replace").strip() or err
        return ActionResult(ok=ok, command=self.build_cli_command(*cmd_args), message="游標校正完成" if ok else raw, raw_output=raw)

    async def join_wifi(self, ssid: str, password: str) -> ActionResult:
        """把 Seeed XIAO ESP32S3 切換到家中 2.4GHz Wi-Fi，讓畫面傳輸接近即時且免耗手機行動數據。"""
        cmd_args = ["net", "join", ssid, password]
        if self._mode == "mock":
            self._mock_state["last_action"] = f"net join {ssid}"
            return ActionResult(ok=True, command=["mock", "net", "join", ssid, "***"], message=f"已模擬加入 Wi-Fi：{ssid}")
        ok, out, err = await asyncio.to_thread(self._run_cli_sync, *cmd_args, timeout=30.0)
        raw = out.decode("utf-8", errors="replace").strip() or err
        if password:
            raw = raw.replace(password, "***")
        return ActionResult(
            ok=ok,
            command=self.build_cli_command("net", "join", ssid, "***"),
            message=f"已切換 Wi-Fi：{ssid}" if ok else raw,
            raw_output=raw,
        )
