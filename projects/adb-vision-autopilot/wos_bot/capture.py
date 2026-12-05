"""高速無視窗 scrcpy H.264 視訊串流接收器（含 500ms 影格新鮮度監控與 adb screencap 備援）。

設計重點（對應【二、速度規格】）：
1. 直接推送 scrcpy-server.jar 至模擬器並建立本地 TCP 隧道，以 raw_stream=true 輸出純 H.264 串流，絕不彈出任何視窗。
2. 啟用 repeat-previous-frame-after:long=100000（每 100 毫秒在靜止畫面補送影格），確保正常連線下影格時間戳每 <= 100ms 必更新。
3. 背景執行緒以 PyAV 解碼為 OpenCV BGR 影格，只保留「最新一張」（零佇列積壓），主執行緒取影格耗時 < 0.1 毫秒。
4. 影格新鮮度超過 500 毫秒未更新時視為串流卡住，背景自動重連 scrcpy，重連期間無縫改用 adb exec-out screencap 備援。
5. 提供 wait_for_roi_change() 輪詢最新影格目標 ROI 變化，取代固定 sleep 乾等。
"""

from __future__ import annotations

import logging
import random
import socket
import struct
import subprocess
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable, Optional, Tuple

import av
import cv2
import numpy as np

from .adb_client import CREATE_NO_WINDOW, AdbClient

# scrcpy v2.7 二進位控制協議常數（對應 ControlMessageReader.java）
SC_CONTROL_MSG_TYPE_INJECT_KEYCODE = 0
SC_CONTROL_MSG_TYPE_INJECT_TOUCH_EVENT = 2
AMOTION_EVENT_ACTION_DOWN = 0
AMOTION_EVENT_ACTION_UP = 1
AMOTION_EVENT_ACTION_MOVE = 2
AKEY_EVENT_ACTION_DOWN = 0
AKEY_EVENT_ACTION_UP = 1
# scrcpy 2.x POINTER_ID_GENERIC_FINGER (-2L unsigned 64-bit)，模擬真實手指觸控而非滑鼠
SCRCPY_POINTER_ID_GENERIC_FINGER = 0xFFFFFFFFFFFFFFFE


@dataclass
class FrameSnapshot:
    frame: np.ndarray
    timestamp_mono: float
    seq: int
    source: str  # 'scrcpy' 或 'adb_fallback'
    _gray_cache: Optional[np.ndarray] = field(default=None, repr=False, compare=False)

    @property
    def age_ms(self) -> float:
        return (time.perf_counter() - self.timestamp_mono) * 1000.0

    def get_gray(self) -> np.ndarray:
        """同影格共享灰階快取（單次轉換供所有錨點與比對共用，耗時 ~0.4ms）。"""
        if self._gray_cache is None and self.frame is not None and self.frame.size > 0:
            self._gray_cache = cv2.cvtColor(self.frame, cv2.COLOR_BGR2GRAY)
        return self._gray_cache if self._gray_cache is not None else np.empty((0, 0), dtype=np.uint8)


class ScrcpyFrameStream:
    """背景持續解碼 scrcpy H.264 視訊串流，主程式隨時取得最新一張 OpenCV 影格。"""

    REMOTE_JAR_PATH = "/data/local/tmp/scrcpy-server-wos.jar"

    def __init__(
        self,
        adb: AdbClient,
        server_jar: str | Path,
        server_version: str = "2.7",
        local_port: int = 27183,
        max_fps: int = 60,
        bit_rate: int = 8_000_000,
        repeat_previous_frame_ms: int = 100,
        stale_timeout_ms: int = 500,
        max_size: int = 0,
        enable_control: bool = True,
        display_size: Tuple[int, int] = (720, 1280),
        logger: Optional[logging.Logger] = None,
    ) -> None:
        self.adb = adb
        self.server_jar = Path(server_jar)
        self.server_version = server_version
        self.local_port = local_port
        self.max_fps = max_fps
        self.bit_rate = bit_rate
        self.repeat_previous_frame_ms = repeat_previous_frame_ms
        self.stale_timeout_sec = stale_timeout_ms / 1000.0
        self.max_size = max_size
        self.enable_control = bool(enable_control)
        self.display_size = (int(display_size[0]), int(display_size[1]))
        self.log = logger or logging.getLogger(f"wos_bot.stream.{adb.serial}")

        self._lock = threading.Lock()
        self._frame_cond = threading.Condition(self._lock)
        self._latest_frame: Optional[np.ndarray] = None
        self._latest_ts_mono: float = 0.0
        self._frame_seq: int = 0
        self._first_frame_event = threading.Event()

        self._stop_event = threading.Event()
        self._force_reconnect_event = threading.Event()
        self._reconnecting = False
        self._worker_thread: Optional[threading.Thread] = None
        self._server_proc: Optional[subprocess.Popen] = None
        self._sock: Optional[socket.socket] = None
        self._control_lock = threading.Lock()
        self._control_sock: Optional[socket.socket] = None
        self._control_fail_streak: int = 0
        self._current_scid: str = ""

        # 統計數據（供 benchmark 與監控讀取）
        self.reconnect_count: int = 0
        self.fallback_count: int = 0
        self.control_inject_count: int = 0

    def start(self, wait_first_frame_sec: float = 8.0) -> bool:
        """啟動背景串流執行緒並等待第一張解碼影格到達。"""
        if not self.server_jar.exists():
            raise FileNotFoundError(f"找不到 scrcpy-server.jar：{self.server_jar}")

        self._stop_event.clear()
        self._first_frame_event.clear()
        self._worker_thread = threading.Thread(
            target=self._stream_supervisor_loop,
            name=f"scrcpy-recv-{self.local_port}",
            daemon=True,
        )
        self._worker_thread.start()
        ok = self._first_frame_event.wait(timeout=wait_first_frame_sec)
        if not ok:
            self.log.warning("等待 scrcpy 首張影格逾時 (%.1fs)，將自動使用 adb screencap 備援並持續重試連線", wait_first_frame_sec)
        return ok

    def stop(self) -> None:
        """乾淨關閉串流執行緒、Socket 與遠端 scrcpy-server 程序。"""
        self._stop_event.set()
        self._force_reconnect_event.set()
        with self._frame_cond:
            self._frame_cond.notify_all()
        self._cleanup_connection()
        if self._worker_thread and self._worker_thread.is_alive():
            self._worker_thread.join(timeout=3.0)

    def restart(self, wait_first_frame_sec: float = 8.0) -> bool:
        """安全重啟 scrcpy 視訊與控制串流（供排程韌性自救呼叫）。"""
        self.stop()
        return self.start(wait_first_frame_sec=wait_first_frame_sec)

    # -------------------- scrcpy v2.7 二進位高速觸控／按鍵注入 --------------------

    @staticmethod
    def pack_touch_packet(
        action: int,
        x: int,
        y: int,
        width: int = 720,
        height: int = 1280,
        pointer_id: int = SCRCPY_POINTER_ID_GENERIC_FINGER,
    ) -> bytes:
        """封裝 scrcpy v2.7 SC_CONTROL_MSG_TYPE_INJECT_TOUCH_EVENT（嚴格 32 bytes Big-Endian）。"""
        pressure = 0x0000 if action == AMOTION_EVENT_ACTION_UP else 0xFFFF
        return struct.pack(
            ">BBQiiHHHii",
            SC_CONTROL_MSG_TYPE_INJECT_TOUCH_EVENT,
            int(action),
            int(pointer_id),
            int(x),
            int(y),
            int(width),
            int(height),
            pressure,
            0,
            0,
        )

    @staticmethod
    def pack_keycode_packet(
        action: int,
        keycode: int = 4,
        repeat: int = 0,
        metastate: int = 0,
    ) -> bytes:
        """封裝 scrcpy v2.7 SC_CONTROL_MSG_TYPE_INJECT_KEYCODE（嚴格 14 bytes Big-Endian）。"""
        return struct.pack(
            ">BBiii",
            SC_CONTROL_MSG_TYPE_INJECT_KEYCODE,
            int(action),
            int(keycode),
            int(repeat),
            int(metastate),
        )

    def is_control_ready(self) -> bool:
        return (self._control_sock is not None) and (not self._reconnecting) and (not self._stop_event.is_set())

    def _send_control_bytes(self, data: bytes) -> bool:
        with self._control_lock:
            sock = self._control_sock
            if sock is None:
                return False
            try:
                sock.sendall(data)
                return True
            except OSError:
                try:
                    sock.close()
                except Exception:
                    pass
                self._control_sock = None
                return False

    def inject_tap(
        self,
        x: int,
        y: int,
        width: Optional[int] = None,
        height: Optional[int] = None,
        hold_sec: Optional[float] = None,
    ) -> bool:
        """透過 scrcpy Control Socket 送出真實手指點擊（38~52ms 跨越 Unity 30fps 單幀防吃鍵，失敗降級 shell）。"""
        if not self.is_control_ready():
            return False
        w = int(width or self.display_size[0])
        h = int(height or self.display_size[1])
        down = self.pack_touch_packet(AMOTION_EVENT_ACTION_DOWN, x, y, w, h)
        up = self.pack_touch_packet(AMOTION_EVENT_ACTION_UP, x, y, w, h)
        if not self._send_control_bytes(down):
            return False
        press = float(hold_sec) if hold_sec is not None else random.uniform(0.038, 0.052)
        if press > 0.0:
            time.sleep(press)
        if not self._send_control_bytes(up):
            return False
        self.control_inject_count += 1
        return True

    def inject_swipe(
        self,
        x1: int,
        y1: int,
        x2: int,
        y2: int,
        duration_ms: int = 300,
        width: Optional[int] = None,
        height: Optional[int] = None,
    ) -> bool:
        """透過 scrcpy Control Socket 送出平滑多段觸控滑動（免除 Android input swipe 啟動延遲）。"""
        if not self.is_control_ready():
            return False
        w = int(width or self.display_size[0])
        h = int(height or self.display_size[1])
        dur_s = max(0.06, float(duration_ms) / 1000.0)
        steps = max(5, min(28, int(round(duration_ms / 18.0))))
        step_sleep = dur_s / float(steps)

        if not self._send_control_bytes(self.pack_touch_packet(AMOTION_EVENT_ACTION_DOWN, x1, y1, w, h)):
            return False
        for i in range(1, steps):
            t = float(i) / float(steps)
            mx = int(round(x1 + (x2 - x1) * t))
            my = int(round(y1 + (y2 - y1) * t))
            time.sleep(step_sleep)
            if not self._send_control_bytes(self.pack_touch_packet(AMOTION_EVENT_ACTION_MOVE, mx, my, w, h)):
                return False
        time.sleep(step_sleep)
        if not self._send_control_bytes(self.pack_touch_packet(AMOTION_EVENT_ACTION_UP, x2, y2, w, h)):
            return False
        self.control_inject_count += 1
        return True

    def inject_keycode(self, keycode: int = 4) -> bool:
        """透過 scrcpy Control Socket 送出 Android 按鍵（預設 KEYCODE_BACK = 4，按壓 42ms 跨越 Unity 30fps 單幀）。"""
        if not self.is_control_ready():
            return False
        down = self.pack_keycode_packet(AKEY_EVENT_ACTION_DOWN, keycode=keycode)
        up = self.pack_keycode_packet(AKEY_EVENT_ACTION_UP, keycode=keycode)
        if not self._send_control_bytes(down):
            return False
        time.sleep(0.042)
        if not self._send_control_bytes(up):
            return False
        self.control_inject_count += 1
        return True

    def trigger_reconnect(self) -> None:
        """手動或由新鮮度監控觸發背景重連（使用 shutdown 喚醒阻塞 recv，避免跨執行緒 close 釀成 WinError 10038 風暴）。"""
        if not self._reconnecting:
            self.reconnect_count += 1
            self._force_reconnect_event.set()
            with self._frame_cond:
                self._frame_cond.notify_all()
            sock = self._sock
            if sock is not None:
                try:
                    sock.shutdown(socket.SHUT_RDWR)
                except OSError:
                    pass

    def get_latest_snapshot(self, copy: bool = False) -> FrameSnapshot:
        """取得最新一張影格；若超過 500ms 未更新，立即觸發背景重連並回傳 adb screencap 備援。"""
        now = time.perf_counter()
        with self._lock:
            frame = self._latest_frame
            ts = self._latest_ts_mono
            seq = self._frame_seq

        if frame is not None and (now - ts) <= self.stale_timeout_sec:
            out = frame.copy() if copy else frame
            return FrameSnapshot(frame=out, timestamp_mono=ts, seq=seq, source="scrcpy")

        # 串流尚未就緒或超過 500ms 沒更新 -> 觸發自動重連，重連期間改用 adb screencap 備援
        if frame is not None and not self._reconnecting:
            age_ms = (now - ts) * 1000.0
            self.log.warning(
                "偵測到 scrcpy 影格超過 %.0fms 未更新 (目前 %.1fms)，觸發自動重連並切換 adb screencap 備援",
                self.stale_timeout_sec * 1000,
                age_ms,
            )
        self.trigger_reconnect()

        fb_img = self.adb.screencap_bgr()
        fb_ts = time.perf_counter()
        self.fallback_count += 1
        return FrameSnapshot(frame=fb_img, timestamp_mono=fb_ts, seq=seq, source="adb_fallback")

    def get_latest_frame(self, copy: bool = False) -> np.ndarray:
        """直接取得最新一張 OpenCV BGR 影格。"""
        return self.get_latest_snapshot(copy=copy).frame

    def wait_for_roi_change(
        self,
        before_frame: np.ndarray,
        roi: Optional[Tuple[int, int, int, int]] = None,
        diff_threshold: float = 6.0,
        predicate: Optional[Callable[[np.ndarray], bool]] = None,
        timeout_sec: float = 5.0,
        poll_interval_ms: float = 15.0,
    ) -> Tuple[bool, FrameSnapshot, float]:
        """點擊後以 1/16 降採樣極速輪詢最新影格直到目標 ROI 發生變化或符合預期條件（禁止固定 sleep 乾等）。

        回傳：(是否偵測到變化, 最新影格快照, 實際等待秒數)
        """
        t0 = time.perf_counter()
        poll_sec = max(0.005, poll_interval_ms / 1000.0)

        if roi is not None:
            rx, ry, rw, rh = roi
            raw_base = before_frame[ry : ry + rh, rx : rx + rw]
        else:
            rx = ry = rw = rh = 0
            raw_base = before_frame

        # v6.6 MaaFramework/ALAS 三段式自適應步長 L1 變化偵測（129 組實測 100.0% 一致，大圖 1/64 降採樣單次比對 < 0.12ms）
        # v6.42 AI2c + v6.56 AW1a：連續記憶體 cur_buf ＋ 單趟融合 cv2.norm(..., NORM_L1) 取代 absdiff+cv2.mean 並省去 diff_buf 配置（再快 1.05x、誤差 1.42e-14）
        roi_area = raw_base.shape[0] * raw_base.shape[1]
        stride = 8 if roi_area > 180000 else (4 if roi_area > 32000 else 2)
        base_crop = np.ascontiguousarray(raw_base[::stride, ::stride])
        cur_buf = np.empty_like(base_crop)
        inv_size = 1.0 / float(base_crop.size)

        last_seq = -1
        while (time.perf_counter() - t0) < timeout_sec:
            snap = self.get_latest_snapshot(copy=False)
            if snap.source == "adb_fallback" or snap.seq != last_seq:
                last_seq = snap.seq
                if predicate is not None:
                    if predicate(snap.frame):
                        return True, snap, time.perf_counter() - t0
                else:
                    cur_raw = snap.frame[ry : ry + rh, rx : rx + rw] if roi is not None else snap.frame
                    cur_crop = cur_raw[::stride, ::stride]
                    if cur_crop.shape == base_crop.shape:
                        cur_buf[...] = cur_crop
                        mean_diff = cv2.norm(cur_buf, base_crop, cv2.NORM_L1) * inv_size
                        if mean_diff >= diff_threshold:
                            return True, snap, time.perf_counter() - t0
                    else:
                        return True, snap, time.perf_counter() - t0
            remain = timeout_sec - (time.perf_counter() - t0)
            if remain <= 0.0:
                break
            # v6.30 Benchmark W1：以 Condition.wait_for() 事件喚醒取代 Windows time.sleep(15ms) 輪詢（喚醒延遲 8.778->0.108ms，快 81.5x！）
            if snap.source == "scrcpy":
                wait_cap = min(remain, max(0.08, self.stale_timeout_sec * 0.5))
                with self._frame_cond:
                    self._frame_cond.wait_for(
                        lambda: self._frame_seq != last_seq
                        or self._stop_event.is_set()
                        or self._force_reconnect_event.is_set(),
                        timeout=wait_cap,
                    )
            else:
                time.sleep(min(poll_sec, remain))

        final_snap = self.get_latest_snapshot(copy=False)
        return False, final_snap, time.perf_counter() - t0

    def wait_until_stable(
        self,
        max_wait_sec: float = 0.36,
        stable_diff: float = 2.2,
        sample_interval_sec: float = 0.045,
    ) -> FrameSnapshot:
        """MaaFramework wait_freezes 風格雙幀穩態早退（v6.30 Benchmark W2：零拷貝 copy=False 快 7.47x、省 2.7MB/次且 0 誤差）。"""
        deadline = time.perf_counter() + max(0.05, float(max_wait_sec))
        prev_snap = self.get_latest_snapshot(copy=False)
        # v6.56 AW1a：單趟融合 cv2.norm(..., NORM_L1) 取代 absdiff+cv2.mean 並省去 diff_buf
        prev_buf = np.ascontiguousarray(prev_snap.frame[::8, ::8])
        cur_buf = np.empty_like(prev_buf)
        inv_size = 1.0 / float(prev_buf.size)
        while time.perf_counter() < deadline:
            time.sleep(sample_interval_sec)
            cur_snap = self.get_latest_snapshot(copy=False)
            cur_sub = cur_snap.frame[::8, ::8]
            if cur_sub.shape == prev_buf.shape:
                cur_buf[...] = cur_sub
                diff = cv2.norm(cur_buf, prev_buf, cv2.NORM_L1) * inv_size
                if diff <= stable_diff:
                    return cur_snap
                prev_buf, cur_buf = cur_buf, prev_buf
            else:
                prev_buf = np.ascontiguousarray(cur_sub)
                cur_buf = np.empty_like(prev_buf)
                inv_size = 1.0 / float(prev_buf.size)
            prev_snap = cur_snap
        return prev_snap

    # -------------------- 內部串流接收與重連邏輯 --------------------

    def _push_server_jar(self) -> None:
        self.adb.run_adb(["push", str(self.server_jar), self.REMOTE_JAR_PATH], timeout=15.0)

    def _cleanup_connection(self) -> None:
        with self._control_lock:
            if self._control_sock is not None:
                try:
                    self._control_sock.close()
                except Exception:
                    pass
                self._control_sock = None

        if self._sock is not None:
            try:
                self._sock.close()
            except Exception:
                pass
            self._sock = None

        if self._server_proc is not None:
            try:
                self._server_proc.kill()
                self._server_proc.wait(timeout=2.0)
            except Exception:
                pass
            self._server_proc = None

        if self._current_scid:
            try:
                self.adb.run_adb(["forward", "--remove", f"tcp:{self.local_port}"], timeout=3.0)
            except Exception:
                pass
            self._current_scid = ""

    def _control_drain_loop(self, ctrl_sock: socket.socket) -> None:
        """背景丟棄裝置透過 Control Socket 回傳之剪貼簿／ACK 封包，防止雙向 TCP 緩衝區塞滿。"""
        while not self._stop_event.is_set() and self._control_sock is ctrl_sock:
            try:
                data = ctrl_sock.recv(4096)
                if not data:
                    break
            except socket.timeout:
                continue
            except OSError:
                break

    def _stream_supervisor_loop(self) -> None:
        while not self._stop_event.is_set():
            self._reconnecting = True
            self._force_reconnect_event.clear()
            try:
                if not self.adb.connect():
                    time.sleep(1.0)
                    continue
                self._push_server_jar()
                self._run_single_session()
            except Exception as exc:
                if not self._stop_event.is_set():
                    if self._force_reconnect_event.is_set():
                        self.log.debug("scrcpy 主動觸發重連收口：%s", exc)
                    else:
                        self.log.warning("scrcpy 串流連線中斷，準備自動重連：%s", exc)
            finally:
                self._cleanup_connection()
            if not self._stop_event.is_set():
                time.sleep(0.3)

    def _run_single_session(self) -> None:
        # 產生 31-bit 正整數十六進位 scid（8 碼小寫 hex）
        scid_int = random.randint(0x00010000, 0x7FFFFFFF)
        scid_hex = f"{scid_int:08x}"
        self._current_scid = scid_hex

        self.adb.run_adb(
            ["forward", f"tcp:{self.local_port}", f"localabstract:scrcpy_{scid_hex}"],
            timeout=5.0,
        )

        # 若連續兩次啟用 control 失敗則安全退回純視訊串流，確保畫面擷取永不中斷
        use_control = self.enable_control and (self._control_fail_streak < 2)
        repeat_us = int(self.repeat_previous_frame_ms * 1000)
        server_args = [
            self.adb.adb_path,
            "-s",
            self.adb.serial,
            "shell",
            f"CLASSPATH={self.REMOTE_JAR_PATH}",
            "app_process",
            "/",
            "com.genymobile.scrcpy.Server",
            self.server_version,
            f"scid={scid_hex}",
            "log_level=warn",
            "video=true",
            "audio=false",
            f"control={'true' if use_control else 'false'}",
            "tunnel_forward=true",
            f"max_fps={self.max_fps}",
            f"video_bit_rate={self.bit_rate}",
            f"video_codec_options=repeat-previous-frame-after:long={repeat_us},i-frame-interval:int=1",
        ]
        if use_control:
            # 關閉裝置／編碼／影格標頭維持純 H.264 視訊串流，僅保留 1-byte dummy 握手確認雙 Socket 同步
            server_args.extend(
                [
                    "send_device_meta=false",
                    "send_codec_meta=false",
                    "send_frame_meta=false",
                    "send_dummy_byte=true",
                    "clipboard_autosync=false",
                ]
            )
        else:
            server_args.append("raw_stream=true")
        if self.max_size > 0:
            server_args.append(f"max_size={self.max_size}")

        self._server_proc = subprocess.Popen(
            server_args,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            creationflags=CREATE_NO_WINDOW,
        )

        # 等待遠端 localabstract socket 就緒並接通 H.264 第一筆封包（control=true 時建立 video + control 雙連線）
        deadline = time.perf_counter() + 6.5
        connected_sock: Optional[socket.socket] = None
        connected_ctrl: Optional[socket.socket] = None
        first_chunk: bytes = b""

        while time.perf_counter() < deadline and not self._stop_event.is_set():
            if self._server_proc.poll() is not None:
                err_out = b""
                if self._server_proc.stderr:
                    err_out = self._server_proc.stderr.read()
                if use_control:
                    self._control_fail_streak += 1
                raise RuntimeError(f"scrcpy-server 提前結束：{err_out.decode('utf-8', 'replace').strip()}")
            s_vid: Optional[socket.socket] = None
            s_ctrl: Optional[socket.socket] = None
            try:
                s_vid = socket.create_connection(("127.0.0.1", self.local_port), timeout=1.0)
                s_vid.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
                s_vid.settimeout(1.2)
                if use_control:
                    # 第 1 步：讀取 scrcpy-server 確認已 accept videoSocket 後送出的 1-byte dummy
                    dummy = s_vid.recv(1)
                    if not dummy:
                        s_vid.close()
                        time.sleep(0.06)
                        continue
                    # 第 2 步：立即建立第 2 條 Control Socket，解除 DesktopConnection.open() 等待
                    s_ctrl = socket.create_connection(("127.0.0.1", self.local_port), timeout=1.5)
                    s_ctrl.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
                    s_ctrl.settimeout(1.0)
                chunk = s_vid.recv(65536)
                if chunk:
                    connected_sock = s_vid
                    connected_ctrl = s_ctrl
                    first_chunk = chunk
                    break
                s_vid.close()
                if s_ctrl is not None:
                    s_ctrl.close()
            except OSError:
                if s_vid is not None:
                    try:
                        s_vid.close()
                    except Exception:
                        pass
                if s_ctrl is not None:
                    try:
                        s_ctrl.close()
                    except Exception:
                        pass
                time.sleep(0.07)

        if connected_sock is None:
            if use_control:
                self._control_fail_streak += 1
            raise TimeoutError("無法連上 scrcpy 本地視訊串流埠")

        self._sock = connected_sock
        self._sock.settimeout(max(0.6, self.stale_timeout_sec * 1.5))
        if connected_ctrl is not None:
            with self._control_lock:
                self._control_sock = connected_ctrl
            self._control_fail_streak = 0
            threading.Thread(
                target=self._control_drain_loop,
                args=(connected_ctrl,),
                name=f"scrcpy-ctrl-drain-{self.local_port}",
                daemon=True,
            ).start()
        self._reconnecting = False
        self.log.info(
            "scrcpy 無視窗視訊串流已接通 (port=%d, scid=%s, control_socket=%s)",
            self.local_port,
            scid_hex,
            "enabled" if connected_ctrl is not None else "fallback_shell",
        )

        # v6.32 Benchmark Y1c：連線成功後才建 H.264 解碼器（省去連線失敗重試無效分配），並設 SLICE＋4 執行緒（解碼快 1.39x、零影格延遲、0 像素誤差）
        codec = av.CodecContext.create("h264", "r")
        codec.thread_type = "SLICE"
        codec.thread_count = 4
        self._decode_chunk(codec, first_chunk)
        while not self._stop_event.is_set() and not self._force_reconnect_event.is_set():
            try:
                data = self._sock.recv(65536)
                if not data:
                    raise ConnectionResetError("scrcpy 視訊串流已關閉 (EOF)")
                self._decode_chunk(codec, data)
            except socket.timeout as exc:
                raise TimeoutError("scrcpy Socket 逾時未收到影格") from exc

    def _decode_chunk(self, codec: av.CodecContext, data: bytes) -> None:
        packets = codec.parse(data)
        for pkt in packets:
            frames = codec.decode(pkt)
            if not frames:
                continue
            # 同一批次若有多張影格，只轉換最新一張以節省 CPU 並保證零積壓
            bgr = frames[-1].to_ndarray(format="bgr24")
            now = time.perf_counter()
            with self._frame_cond:
                self._latest_frame = bgr
                self._latest_ts_mono = now
                self._frame_seq += len(frames)
                self._frame_cond.notify_all()
            if not self._first_frame_event.is_set():
                self._first_frame_event.set()
