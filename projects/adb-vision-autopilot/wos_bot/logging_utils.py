"""日誌寫入（logs/日期.log，支援跨午夜自動換日）與任務截圖環狀留存工具。"""

from __future__ import annotations

import atexit
import logging
import os
import queue
import threading
from datetime import datetime
from pathlib import Path
from typing import Optional

import cv2
import numpy as np

from .config_loader import PROJECT_ROOT

MAX_OK_SCREENSHOTS_PER_DAY = 50
MAX_FAIL_SCREENSHOTS_PER_DAY = 120
_SHOT_WRITE_COUNTER = 0
_SHOT_QUEUE: "queue.Queue[Optional[tuple[Path, np.ndarray, Path]]]" = queue.Queue(maxsize=24)
_SHOT_WORKER_LOCK = threading.Lock()
_SHOT_WORKER_STARTED = False
# v6.32 Benchmark Y2a：PNG RLE 策略實測編碼提速 1.56x（60.38->38.81ms）、檔案再小 3.8%（869->836KB）、100% 位元級無損
_PNG_FAST_PARAMS = [
    int(cv2.IMWRITE_PNG_COMPRESSION),
    1,
    int(cv2.IMWRITE_PNG_STRATEGY),
    int(cv2.IMWRITE_PNG_STRATEGY_RLE),
]


def _screenshot_worker_loop() -> None:
    global _SHOT_WRITE_COUNTER
    while True:
        item = _SHOT_QUEUE.get()
        try:
            if item is None:
                return
            out_path, frame_bgr, day_dir = item
            day_dir.mkdir(parents=True, exist_ok=True)
            ok, buf = cv2.imencode(".png", frame_bgr, _PNG_FAST_PARAMS)
            if ok:
                out_path.write_bytes(buf.tobytes())
                _SHOT_WRITE_COUNTER += 1
                if _SHOT_WRITE_COUNTER % 10 == 0:
                    _prune_old_screenshots(day_dir)
        except Exception:
            pass
        finally:
            _SHOT_QUEUE.task_done()


def _ensure_screenshot_worker() -> None:
    global _SHOT_WORKER_STARTED
    if _SHOT_WORKER_STARTED:
        return
    with _SHOT_WORKER_LOCK:
        if _SHOT_WORKER_STARTED:
            return
        t = threading.Thread(target=_screenshot_worker_loop, name="wos-shot-writer", daemon=True)
        t.start()
        _SHOT_WORKER_STARTED = True


def flush_screenshot_queue(timeout: float = 2.0) -> None:
    """等待背景非同步截圖寫入佇列清空（程式結束時呼叫，避免遺漏最後幾張截圖）。"""
    if not _SHOT_WORKER_STARTED:
        return
    deadline = datetime.now().timestamp() + max(0.1, float(timeout))
    while not _SHOT_QUEUE.empty() and datetime.now().timestamp() < deadline:
        threading.Event().wait(0.02)


atexit.register(flush_screenshot_queue, 1.5)


class DailyDateFileHandler(logging.FileHandler):
    """跨午夜（00:00）自動切換寫入當日 logs/YYYY-MM-DD.log 的 UTF-8 日誌處理器。"""

    def __init__(self, logs_dir: Path, encoding: str = "utf-8") -> None:
        self._logs_dir = logs_dir
        self._logs_dir.mkdir(parents=True, exist_ok=True)
        self._current_date = datetime.now().strftime("%Y-%m-%d")
        super().__init__(self._logs_dir / f"{self._current_date}.log", encoding=encoding)

    def emit(self, record: logging.LogRecord) -> None:
        today_str = datetime.now().strftime("%Y-%m-%d")
        if today_str != self._current_date:
            self.acquire()
            try:
                if today_str != self._current_date:
                    if self.stream:
                        try:
                            self.stream.close()
                        except Exception:
                            pass
                        self.stream = None  # type: ignore[assignment]
                    self._current_date = today_str
                    self.baseFilename = os.fspath(self._logs_dir / f"{today_str}.log")
                    self.stream = self._open()
            finally:
                self.release()
        super().emit(record)


def setup_logger(instance_name: str = "main") -> logging.Logger:
    """建立每日獨立日誌檔 logs/YYYY-MM-DD.log（全程 UTF-8 繁體中文，跨日自動切換）。"""
    logs_dir = PROJECT_ROOT / "logs"
    logs_dir.mkdir(parents=True, exist_ok=True)

    logger_name = f"wos_bot.{instance_name}"
    logger = logging.getLogger(logger_name)
    logger.setLevel(logging.INFO)

    if not logger.handlers:
        fmt = logging.Formatter(
            fmt=f"%(asctime)s [{instance_name}] [%(levelname)s] %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S",
        )
        fh = DailyDateFileHandler(logs_dir, encoding="utf-8")
        fh.setFormatter(fmt)
        logger.addHandler(fh)

    return logger


def _prune_old_screenshots(
    day_dir: Path,
    max_ok_keep: int = MAX_OK_SCREENSHOTS_PER_DAY,
    max_fail_keep: int = MAX_FAIL_SCREENSHOTS_PER_DAY,
) -> None:
    """限制單日成功與失敗截圖保留數量，避免 24 小時常駐產生上萬張圖片塞爆雲端同步空間。"""
    try:
        pngs = [p for p in day_dir.iterdir() if p.is_file() and p.suffix.lower() == ".png"]
        ok_files = sorted((p for p in pngs if "_ok" in p.name), key=lambda p: p.name)
        fail_files = sorted((p for p in pngs if "_fail" in p.name), key=lambda p: p.name)
        if len(ok_files) > max_ok_keep:
            for old_file in ok_files[:-max_ok_keep]:
                old_file.unlink(missing_ok=True)
        if len(fail_files) > max_fail_keep:
            for old_file in fail_files[:-max_fail_keep]:
                old_file.unlink(missing_ok=True)
    except Exception:
        pass


def save_task_screenshot(
    frame_bgr: np.ndarray,
    task_name: str,
    success: bool,
    instance_name: str = "instance_0",
    note: str = "",
    sync: bool = False,
) -> Optional[Path]:
    """將任務成功或失敗當下的 OpenCV BGR 影格非同步背景寫入 logs/screenshots/日期/（主執行緒零阻塞）。"""
    global _SHOT_WRITE_COUNTER
    if frame_bgr is None or frame_bgr.size == 0:
        return None
    if success and note in ("done", "wait"):
        return None

    now = datetime.now()
    day_dir = PROJECT_ROOT / "logs" / "screenshots" / now.strftime("%Y-%m-%d")

    status_tag = "ok" if success else "fail"
    safe_note = f"_{note}" if note else ""
    filename = f"{now.strftime('%H%M%S_%f')[:-3]}_{instance_name}_{task_name}_{status_tag}{safe_note}.png"
    out_path = day_dir / filename

    if sync or task_name == "emergency_pause":
        day_dir.mkdir(parents=True, exist_ok=True)
        ok, buf = cv2.imencode(".png", frame_bgr, _PNG_FAST_PARAMS)
        if not ok:
            return None
        out_path.write_bytes(buf.tobytes())
        _SHOT_WRITE_COUNTER += 1
        if _SHOT_WRITE_COUNTER % 10 == 0:
            _prune_old_screenshots(day_dir)
        return out_path

    _ensure_screenshot_worker()
    frame_copy = frame_bgr.copy()
    try:
        _SHOT_QUEUE.put_nowait((out_path, frame_copy, day_dir))
    except queue.Full:
        # 佇列滿載時丟棄一般成功截圖以保主執行緒零延遲；失敗截圖則淘汰最舊項目後入隊
        if success:
            return None
        try:
            _SHOT_QUEUE.get_nowait()
            _SHOT_QUEUE.task_done()
        except queue.Empty:
            pass
        try:
            _SHOT_QUEUE.put_nowait((out_path, frame_copy, day_dir))
        except queue.Full:
            return None
    return out_path
