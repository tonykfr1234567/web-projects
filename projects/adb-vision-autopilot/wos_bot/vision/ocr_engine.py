"""第 2 級視覺辨識：PaddleOCR 局部 ROI 數字、資源、體力、倒數計時與黑名單文字辨識引擎。

設計規格（對應【一、2b】、【一、5】、【三、6】）：
1. 嚴格只裁切目標 ROI (x, y, w, h) 小圖送入 PaddleOCR，絕不對整張 720x1280 畫面做全圖 OCR。
2. 單行數值／倒數（高度 <= 52px）優先走 det=False 純識別快速通道（約 15~30 毫秒），信心度不足才退回 det=True。
3. 內建遊戲數值解析器：純整數（533,942,711）、資源縮寫（103.7萬 / 3.6億 / 12.5M）、比例（32/32 體力或隊列）、倒數秒數（HH:MM:SS / MM:SS）。
4. 內建 blacklist.yaml 安全防護檢查（攔截購買、儲值、鑽石、退出聯盟等）與「其他裝置登入／斷線」偵測。
"""

from __future__ import annotations

import functools
import hashlib
import logging
import os
import re
import threading
import time
import zlib
from collections import OrderedDict
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional, Tuple

import cv2
import numpy as np
import yaml

from ..config_loader import PROJECT_ROOT
from .fast_features import HudDigitRecognizer

try:
    from rapidfuzz import fuzz as _rf_fuzz, process as _rf_process
except Exception:
    _rf_fuzz = None
    _rf_process = None

# 抑制 Paddle 底層多餘 C++ 日誌輸出並限制執行緒記憶體池（v6.31 Benchmark X1）
os.environ.setdefault("GLOG_minloglevel", "2")
os.environ.setdefault("FLAGS_allocator_strategy", "auto_growth")
os.environ.setdefault("KMP_DUPLICATE_LIB_OK", "TRUE")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "4")
os.environ.setdefault("MKL_NUM_THREADS", "4")


@dataclass
class OcrResult:
    text: str
    confidence: float
    lines: list[Tuple[str, float]]
    roi: Tuple[int, int, int, int]
    elapsed_ms: float


@dataclass
class OcrTextBox:
    text: str
    confidence: float
    center: Tuple[int, int]          # 全畫面 720x1280 座標系中心點
    bbox: Tuple[int, int, int, int]  # 全畫面 (x, y, w, h)


class RoiOcrEngine:
    """封裝 PaddleOCR 局部 ROI 讀取、遊戲數值轉換與黑名單攔截。"""

    # 將常見繁體與異體字統一正規化為簡體比對鍵，解決 PP-OCRv4 ch 模型遇到繁體介面時產生「繁簡混雜字串」的問題
    # v6.28 Benchmark U2b：三合一單趟 C 層 str.maketrans（繁轉簡＋A-Z轉a-z＋刪空白）搭配 lru_cache(2048)，單趟快 1.68x、快取命中快 11.72x、0/5000 差異
    _ZH_NORM_TABLE = str.maketrans(
        "購買儲值鑽鉆鐵確確認聯盟刪註銷帳號裝置網路連線斷逾時週禮費領點數臺幣偵結閒隊練訓醫療競場獸鍵讀務長級進戰報統爐營ABCDEFGHIJKLMNOPQRSTUVWXYZ",
        "购买充值钻钻铁确确认联盟删注销账号装置网络连线断逾时周礼费领点数台币侦结闲队练训医疗竞场兽键读务长级进战报统炉营abcdefghijklmnopqrstuvwxyz",
        " ",
    )

    @staticmethod
    @functools.lru_cache(maxsize=2048)
    def _normalize_zh_cached(text: str) -> str:
        return text.translate(RoiOcrEngine._ZH_NORM_TABLE)

    @classmethod
    def normalize_zh(cls, text: str) -> str:
        if not text:
            return ""
        return cls._normalize_zh_cached(text)

    _UNIT_MULTIPLIERS = {
        "k": 1_000.0,
        "K": 1_000.0,
        "千": 1_000.0,
        "w": 10_000.0,
        "W": 10_000.0,
        "万": 10_000.0,
        "萬": 10_000.0,
        "m": 1_000_000.0,
        "M": 1_000_000.0,
        "亿": 100_000_000.0,
        "億": 100_000_000.0,
        "b": 1_000_000_000.0,
        "B": 1_000_000_000.0,
    }

    # 絕對不可豁免的高風險核心關鍵字（嚴守零鑽石／零現金／零鑰匙／不退盟紅線）
    _NEVER_EXEMPT_KEYS = frozenset(
        {
            "购买", "充值", "储值", "钻石", "确认消耗", "消耗", "花费", "解散", "退出联盟",
            "退盟", "删除", "注销账号", "使用确认", "确定要使用", "黄金钥匙", "白银钥匙",
            "招募10次", "立即完成", "立即升级", "立即研究", "立即治疗", "立即训练", "继续领取",
        }
    )
    # 常見 2 字高風險詞之 1 字 OCR 形近誤讀防呆表（補足 RapidFuzz 對長度 2 字詞過度敏感之空白）
    _TWO_CHAR_TYPO_GUARD = (
        ("钻右", "钻石"), ("钻百", "钻石"), ("钻白", "钻石"), ("钻名", "钻石"), ("粘石", "钻石"),
        ("充直", "充值"), ("充値", "充值"), ("购实", "购买"), ("购卖", "购买"), ("财买", "购买"),
        ("花弗", "花费"), ("花費", "花费"), ("消秏", "消耗"), ("退蒙", "退盟"), ("退盟", "退盟"),
    )

    def __init__(
        self,
        blacklist_yaml: Optional[Path] = None,
        lang: str = "ch",
        logger: Optional[logging.Logger] = None,
    ) -> None:
        self.lang = lang
        self.blacklist_path = blacklist_yaml or (PROJECT_ROOT / "blacklist.yaml")
        self.log = logger or logging.getLogger("wos_bot.vision.ocr")
        self._ocr: Any = None
        self._ocr_lock = threading.Lock()
        self.hud_digits = HudDigitRecognizer(PROJECT_ROOT / "templates" / "hud_glyphs.json")
        # ROI 像素指紋 LRU 快取（像素有任何變動即雜湊失效重跑，兼顧極速與 100% 零鑽石黑名單精準度）
        self._roi_cache: "OrderedDict[Tuple[Any, ...], Tuple[float, OcrResult]]" = OrderedDict()
        self._roi_cache_max: int = 192
        self._roi_cache_ttl_sec: float = 3.0
        self.cache_hits: int = 0
        self.cache_misses: int = 0
        self.hud_digit_hits: int = 0
        self.hud_digit_fallbacks: int = 0

        self.blacklist_keywords: list[str] = []
        self._exact_blacklist_norms: list[Tuple[str, str]] = []
        self._exact_blacklist_re: Optional[re.Pattern[str]] = None
        self._exact_norm_to_kw: dict[str, str] = {}
        self._combined_currency_re: Optional[re.Pattern[str]] = None
        self._fuzzy_blacklist_norms: list[Tuple[str, str]] = []
        self._fuzzy_3_nkw: list[str] = []
        self._fuzzy_3_orig: list[str] = []
        self._fuzzy_4_nkw: list[str] = []
        self._fuzzy_4_orig: list[str] = []
        self._fuzzy_5p_nkw: list[str] = []
        self._fuzzy_5p_orig: list[str] = []
        self.blacklist_regexes: list[re.Pattern[str]] = []
        self.disconnect_keywords: list[str] = []
        self.reload_blacklist()

    @staticmethod
    def get_backend_info() -> dict[str, Any]:
        """回報目前 OCR 後端與選配加速庫（RapidOCR / RapidFuzz）可用狀態。"""
        rapid_avail = False
        for mod_name in ("rapidocr", "rapidocr_onnxruntime"):
            try:
                __import__(mod_name)
                rapid_avail = True
                break
            except Exception:
                pass
        return {
            "active_backend": "paddleocr_onednn",
            "rapidocr_available": rapid_avail,
            "rapidfuzz_available": _rf_fuzz is not None,
        }

    def reload_blacklist(self) -> None:
        """載入或熱更新 blacklist.yaml 並建立 RapidFuzz 抗誤讀正規化索引。"""
        if not self.blacklist_path.exists():
            self.blacklist_keywords = ["購買", "儲值", "鑽石", "確認消耗", "解散", "退出聯盟", "刪除"]
            self.blacklist_regexes = []
            self.disconnect_keywords = ["其他裝置登入", "其他设备登录", "網路連線中斷", "网络连接中断"]
        else:
            data: dict[str, Any] = yaml.safe_load(self.blacklist_path.read_text(encoding="utf-8")) or {}
            self.blacklist_keywords = [str(k).strip() for k in (data.get("keywords") or []) if str(k).strip()]
            self.blacklist_regexes = [
                re.compile(str(pat), re.IGNORECASE)
                for pat in (data.get("regex_patterns") or [])
                if str(pat).strip()
            ]
            self.disconnect_keywords = [
                str(k).strip() for k in (data.get("disconnect_keywords") or []) if str(k).strip()
            ]

        # v6.24 Benchmark Q1b：預先正規化精確黑名單並依字長分桶（3 / 4 / 5+ 字）供 RapidFuzz C++ process.extractOne 一次掃描（提速 2.97x、0/200 誤差）
        # v6.42 Benchmark AI1c：預編譯單一 C 層 re.Pattern 聯合比對 40+ 精確關鍵字與多重貨幣正則（精確路徑快 3.24x、完整路徑快 1.23x、0/400 布林差異）
        self._exact_blacklist_norms = [(kw, self.normalize_zh(kw)) for kw in self.blacklist_keywords]
        exact_map: dict[str, str] = {}
        exact_nkws: list[str] = []
        for kw, nkw in self._exact_blacklist_norms:
            if nkw and nkw not in exact_map:
                exact_map[nkw] = kw
                exact_nkws.append(nkw)
        self._exact_norm_to_kw = exact_map
        self._exact_blacklist_re = (
            re.compile("|".join(re.escape(k) for k in exact_nkws)) if exact_nkws else None
        )
        self._combined_currency_re = (
            re.compile("|".join(f"(?:{rx.pattern})" for rx in self.blacklist_regexes), re.IGNORECASE)
            if self.blacklist_regexes
            else None
        )
        seen_norm: set[str] = set()
        fuzzy_list: list[Tuple[str, str]] = []
        for kw in list(self.blacklist_keywords) + ["继续领取", "每日限购"]:
            nkw = self.normalize_zh(kw)
            if len(nkw) >= 3 and nkw not in seen_norm:
                seen_norm.add(nkw)
                fuzzy_list.append((kw, nkw))
        self._fuzzy_blacklist_norms = fuzzy_list
        self._fuzzy_3_nkw = [n for _, n in fuzzy_list if len(n) == 3]
        self._fuzzy_3_orig = [o for o, n in fuzzy_list if len(n) == 3]
        self._fuzzy_4_nkw = [n for _, n in fuzzy_list if len(n) == 4]
        self._fuzzy_4_orig = [o for o, n in fuzzy_list if len(n) == 4]
        self._fuzzy_5p_nkw = [n for _, n in fuzzy_list if len(n) >= 5]
        self._fuzzy_5p_orig = [o for o, n in fuzzy_list if len(n) >= 5]

    def _ensure_engine(self) -> Any:
        if self._ocr is None:
            from paddleocr import PaddleOCR

            t0 = time.perf_counter()
            # v6.17 (J2d) + v6.23 (P3) 實測最佳化：關閉 MKL-DNN + cpu_threads=4 + det_limit_side_len=384 + rec_image_shape="3, 48, 192"
            # 批次單行 det=False 再提速 1.30x (759.7->586.2ms, 12/12 exact)、完整左側欄 det=True 再提速 1.20x (1152.5->959.7ms, 5/5 exact)！
            cpu_threads = max(2, min(4, int(os.cpu_count() or 4)))
            ocr_kwargs: dict[str, Any] = {
                "use_angle_cls": False,
                "lang": self.lang,
                "show_log": False,
                "enable_mkldnn": False,
                "cpu_threads": cpu_threads,
                "det_limit_side_len": 384,
                "det_limit_type": "max",
                "rec_batch_num": 16,
                "rec_image_shape": "3, 48, 192",
            }
            # 若離線安裝包內含預打包之 vendor/paddleocr_models/whl，直接載入本機模型、完全不需連網下載
            bundled_whl = PROJECT_ROOT / "vendor" / "paddleocr_models" / "whl"
            det_src = bundled_whl / "det" / "ch" / "ch_PP-OCRv4_det_infer"
            rec_src = bundled_whl / "rec" / "ch" / "ch_PP-OCRv4_rec_infer"
            if det_src.exists() and rec_src.exists():
                active_whl = bundled_whl
                # Paddle C++ std::ifstream 在 Windows 遇到含中文字元路徑會打不開 .pdmodel，自動鏡像至純英文快取路徑
                if not str(bundled_whl).isascii():
                    import shutil
                    import tempfile

                    tmp_base = Path(tempfile.gettempdir())
                    if not str(tmp_base).isascii():
                        tmp_base = Path(os.environ.get("ProgramData", r"C:\ProgramData"))
                    ascii_whl = tmp_base / "wos_autopilot_ocr" / "whl"
                    if not (ascii_whl / "rec" / "ch" / "ch_PP-OCRv4_rec_infer" / "inference.pdmodel").exists():
                        ascii_whl.mkdir(parents=True, exist_ok=True)
                        shutil.copytree(bundled_whl, ascii_whl, dirs_exist_ok=True)
                    active_whl = ascii_whl

                det_dir = active_whl / "det" / "ch" / "ch_PP-OCRv4_det_infer"
                rec_dir = active_whl / "rec" / "ch" / "ch_PP-OCRv4_rec_infer"
                cls_dir = active_whl / "cls" / "ch_ppocr_mobile_v2.0_cls_infer"
                ocr_kwargs["det_model_dir"] = str(det_dir)
                ocr_kwargs["rec_model_dir"] = str(rec_dir)
                if cls_dir.exists():
                    ocr_kwargs["cls_model_dir"] = str(cls_dir)

            try:
                self._ocr = PaddleOCR(**ocr_kwargs)
            except Exception as exc:
                self.log.warning("PaddleOCR MKL-DNN 啟動失敗，自動退回標準 CPU 模式：%s", exc)
                ocr_kwargs["enable_mkldnn"] = False
                self._ocr = PaddleOCR(**ocr_kwargs)
            self.log.info(
                "PaddleOCR 引擎初始化完成 (lang=%s, mkldnn=%s, threads=%d, 耗時 %.1f ms)",
                self.lang,
                ocr_kwargs.get("enable_mkldnn"),
                cpu_threads,
                (time.perf_counter() - t0) * 1000.0,
            )
        return self._ocr

    @staticmethod
    def _shrink_paddle_memory(eng: Any) -> None:
        """v6.31 Benchmark X1：多行偵測 (det=True) 後釋放 PaddleInference 中間張量並壓縮 CPU 記憶體池（實測狂省 2,016 MB / -62.3%、25/25 零差異）。"""
        for attr in ("text_detector", "text_recognizer"):
            pred = getattr(getattr(eng, attr, None), "predictor", None)
            if pred is None:
                continue
            try:
                if hasattr(pred, "clear_intermediate_tensor"):
                    pred.clear_intermediate_tensor()
                if hasattr(pred, "try_shrink_memory"):
                    pred.try_shrink_memory()
            except Exception:
                pass

    def warmup(self) -> None:
        """預熱推理引擎，避免首次呼叫產生模型載入延遲。"""
        eng = self._ensure_engine()
        dummy = np.zeros((32, 96, 3), dtype=np.uint8)
        with self._ocr_lock:
            eng.ocr(dummy, det=False, rec=True, cls=False)

    @staticmethod
    def crop_roi(frame: np.ndarray, roi: Tuple[int, int, int, int]) -> Tuple[np.ndarray, Tuple[int, int, int, int]]:
        fh, fw = frame.shape[:2]
        rx, ry, rw, rh = roi
        x0 = max(0, min(fw - 1, int(rx)))
        y0 = max(0, min(fh - 1, int(ry)))
        x1 = max(x0 + 1, min(fw, int(rx + rw)))
        y1 = max(y0 + 1, min(fh, int(ry + rh)))
        return frame[y0:y1, x0:x1], (x0, y0, x1 - x0, y1 - y0)

    @staticmethod
    def roi_around_point(
        x: int,
        y: int,
        width: int = 160,
        height: int = 72,
        frame_size: Tuple[int, int] = (720, 1280),
    ) -> Tuple[int, int, int, int]:
        """以目標點擊座標為中心建立局部按鈕檢查 ROI。"""
        fw, fh = frame_size
        x0 = max(0, min(fw - width, int(x - width // 2)))
        y0 = max(0, min(fh - height, int(y - height // 2)))
        return (x0, y0, min(width, fw - x0), min(height, fh - y0))

    @staticmethod
    def _crop_digest(crop: np.ndarray) -> int:
        """計算 ROI 像素快速 64 位元雜湊（v6.65 Benchmark BF3a：單趟半切雙段 crc32 取代雙趟 crc32+adler32，4,877.36->4,576.77ms 再快 1.07x、56/56 唯一且 100% 靈敏）。"""
        step = 2 if (crop.shape[0] * crop.shape[1]) <= 120_000 else 4
        mv = memoryview(np.ascontiguousarray(crop[::step, ::step])).cast("B")
        mid = len(mv) >> 1
        return ((zlib.crc32(mv[:mid]) & 0xFFFFFFFF) << 32) | (zlib.crc32(mv[mid:]) & 0xFFFFFFFF)

    @classmethod
    def has_dark_modal_backdrop(cls, frame: np.ndarray, corner_thresh: float = 95.0) -> bool:
        """0.1ms 暗幕前置濾網：判斷畫面四角是否覆蓋系統彈窗／斷線／頂號之半透明黑幕。"""
        if frame is None or frame.size == 0:
            return False
        fh, fw = frame.shape[:2]
        if fh < 140 or fw < 140:
            return True
        # v6.67 Benchmark BH3a：TLS 連續 (64,16,3) 四角拼接＋單次 cv2.sumElems 取代 4 次跨距呼叫（1,347.14->1,106.59ms 再快 1.22x、0/8 誤差）
        cbuf = getattr(cls._BRIGHT_TXT_TLS, "corner_buf", None)
        if cbuf is None:
            cbuf = np.empty((64, 16, 3), dtype=np.uint8)
            cls._BRIGHT_TXT_TLS.corner_buf = cbuf
        cbuf[0:16] = frame[:64:4, :64:4]
        cbuf[16:32] = frame[:64:4, fw - 64 :: 4]
        cbuf[32:48] = frame[fh - 64 :: 4, :64:4]
        cbuf[48:64] = frame[fh - 64 :: 4, fw - 64 :: 4]
        s = cv2.sumElems(cbuf)
        return ((s[0] + s[1] + s[2]) / 3072.0) < corner_thresh

    _BRIGHT_TXT_LO = np.array([0, 0, 180], dtype=np.uint8)
    _BRIGHT_TXT_HI = np.array([180, 95, 255], dtype=np.uint8)
    _BRIGHT_TXT_TLS = threading.local()
    _BTN_G_LO = np.array([36, 100, 110], dtype=np.uint8)
    _BTN_G_HI = np.array([86, 255, 255], dtype=np.uint8)
    _BTN_S_LO = np.array([8, 68, 112], dtype=np.uint8)
    _BTN_S_HI = np.array([135, 255, 255], dtype=np.uint8)
    _BTN_CLOSE_K = cv2.getStructuringElement(cv2.MORPH_RECT, (9, 5))

    @classmethod
    def has_bright_text_pixels(cls, crop: np.ndarray, min_ratio: float = 0.012, max_ratio: float = 0.62) -> bool:
        """白字筆畫像素閘門（v6.20 M3a 1.86x + v6.63 Benchmark BD4a 形狀精準連續 TLS dst=：3,952.25->3,474.99ms 再快 1.14x、0/64 誤差）。"""
        if crop is None or crop.size == 0:
            return False
        ch, cw = crop.shape[:2]
        cache = getattr(cls._BRIGHT_TXT_TLS, "buf_cache", None)
        if cache is None:
            cache = {}
            cls._BRIGHT_TXT_TLS.buf_cache = cache
        key = (ch, cw)
        pair = cache.get(key)
        if pair is None:
            if len(cache) >= 32:
                cache.clear()
            pair = (np.empty((ch, cw, 3), dtype=np.uint8), np.empty((ch, cw), dtype=np.uint8))
            cache[key] = pair
        hsv, mask = pair
        cv2.cvtColor(crop, cv2.COLOR_BGR2HSV, dst=hsv)
        cv2.inRange(hsv, cls._BRIGHT_TXT_LO, cls._BRIGHT_TXT_HI, dst=mask)
        cnt = cv2.countNonZero(mask)
        ratio = float(cnt) / float(ch * cw)
        return min_ratio <= ratio <= max_ratio

    def read_roi_text(
        self,
        frame: np.ndarray,
        roi: Tuple[int, int, int, int],
        single_line: Optional[bool] = None,
        allow_det_fallback: bool = True,
    ) -> OcrResult:
        """裁切指定 ROI 並執行 PaddleOCR 文字／數字辨識（內建像素指紋 LRU 快取，像素變動即自動失效）。"""
        t0 = time.perf_counter()
        if frame is None or frame.size == 0:
            return OcrResult(text="", confidence=0.0, lines=[], roi=roi, elapsed_ms=0.0)

        crop, clamped_roi = self.crop_roi(frame, roi)
        ch, cw = crop.shape[:2]
        use_single_line = (ch <= 52) if single_line is None else single_line
        cache_key = (clamped_roi, bool(use_single_line), bool(allow_det_fallback), self._crop_digest(crop))
        now_m = time.perf_counter()

        cached = self._roi_cache.get(cache_key)
        if cached is not None and (now_m - cached[0]) <= self._roi_cache_ttl_sec:
            self._roi_cache.move_to_end(cache_key)
            self.cache_hits += 1
            prev = cached[1]
            return OcrResult(
                text=prev.text,
                confidence=prev.confidence,
                lines=list(prev.lines),
                roi=prev.roi,
                elapsed_ms=(time.perf_counter() - t0) * 1000.0,
            )

        self.cache_misses += 1
        eng = self._ensure_engine()
        lines: list[Tuple[str, float]] = []
        if use_single_line:
            padded = cv2.copyMakeBorder(crop, 4, 4, 6, 6, cv2.BORDER_REPLICATE)
            with self._ocr_lock:
                raw_rec = eng.ocr(padded, det=False, rec=True, cls=False)
            if raw_rec and raw_rec[0]:
                for item in raw_rec[0]:
                    if isinstance(item, (list, tuple)) and len(item) >= 2:
                        txt = str(item[0]).strip()
                        conf = float(item[1])
                        if txt and conf >= 0.65:
                            lines.append((txt, conf))

        # 若單行快速通道未取得高信心結果且允許退回，或多行區塊（按鈕＋圖示、彈窗），使用 det=True
        if not lines and (not use_single_line or allow_det_fallback):
            padded_det = cv2.copyMakeBorder(crop, 6, 6, 6, 6, cv2.BORDER_REPLICATE) if min(ch, cw) < 64 else crop
            with self._ocr_lock:
                raw_det = eng.ocr(padded_det, det=True, rec=True, cls=False)
                self._shrink_paddle_memory(eng)
            if raw_det and raw_det[0]:
                for det_line in raw_det[0]:
                    if isinstance(det_line, (list, tuple)) and len(det_line) >= 2:
                        rec_pair = det_line[1]
                        txt = str(rec_pair[0]).strip()
                        conf = float(rec_pair[1])
                        if txt:
                            lines.append((txt, conf))

        joined = " ".join(t for t, _ in lines).strip()
        avg_conf = float(sum(c for _, c in lines) / len(lines)) if lines else 0.0
        done_m = time.perf_counter()
        elapsed_ms = (done_m - t0) * 1000.0
        out = OcrResult(
            text=joined,
            confidence=avg_conf,
            lines=lines,
            roi=clamped_roi,
            elapsed_ms=elapsed_ms,
        )
        self._roi_cache[cache_key] = (done_m, out)
        while len(self._roi_cache) > self._roi_cache_max:
            self._roi_cache.popitem(last=False)
        return out

    def read_batch_single_line(
        self,
        frame: np.ndarray,
        rois: list[Tuple[int, int, int, int]],
        min_conf: float = 0.60,
    ) -> list[OcrResult]:
        """單次前向傳播批次識別多個單行按鈕 ROI（將 N 次引擎呼叫壓縮為 1 次，支援像素指紋快取）。"""
        if not rois or frame is None or frame.size == 0:
            return []

        now_m = time.perf_counter()
        results: list[Optional[OcrResult]] = [None] * len(rois)
        miss_indices: list[int] = []
        miss_padded: list[np.ndarray] = []
        miss_meta: list[Tuple[Tuple[int, int, int, int], Tuple[Any, ...]]] = []

        for idx, roi in enumerate(rois):
            crop, clamped = self.crop_roi(frame, roi)
            ckey = (clamped, True, False, self._crop_digest(crop))
            cached = self._roi_cache.get(ckey)
            if cached is not None and (now_m - cached[0]) <= self._roi_cache_ttl_sec:
                self._roi_cache.move_to_end(ckey)
                self.cache_hits += 1
                prev = cached[1]
                results[idx] = OcrResult(
                    text=prev.text,
                    confidence=prev.confidence,
                    lines=list(prev.lines),
                    roi=prev.roi,
                    elapsed_ms=0.05,
                )
            else:
                self.cache_misses += 1
                miss_indices.append(idx)
                miss_padded.append(cv2.copyMakeBorder(crop, 4, 4, 6, 6, cv2.BORDER_REPLICATE))
                miss_meta.append((clamped, ckey))

        if miss_padded:
            t_b = time.perf_counter()
            eng = self._ensure_engine()
            rec_pairs: list[Tuple[str, float]] = []
            if hasattr(eng, "text_recognizer"):
                try:
                    with self._ocr_lock:
                        raw_out, _ = eng.text_recognizer(miss_padded)
                    for pair in raw_out:
                        txt = str(pair[0]).strip() if pair else ""
                        conf = float(pair[1]) if pair and len(pair) >= 2 else 0.0
                        rec_pairs.append((txt, conf))
                except Exception:
                    rec_pairs = []

            if len(rec_pairs) != len(miss_padded):
                rec_pairs = []
                for pad_img in miss_padded:
                    with self._ocr_lock:
                        raw = eng.ocr(pad_img, det=False, rec=True, cls=False)
                    txt, conf = "", 0.0
                    if raw and raw[0] and isinstance(raw[0][0], (list, tuple)) and len(raw[0][0]) >= 2:
                        txt = str(raw[0][0][0]).strip()
                        conf = float(raw[0][0][1])
                    rec_pairs.append((txt, conf))

            done_b = time.perf_counter()
            per_ms = ((done_b - t_b) * 1000.0) / float(len(miss_padded))
            for k, orig_idx in enumerate(miss_indices):
                clamped, ckey = miss_meta[k]
                txt, conf = rec_pairs[k]
                if not txt or conf < min_conf:
                    txt, conf = "", 0.0
                lines = [(txt, conf)] if txt else []
                res = OcrResult(text=txt, confidence=conf, lines=lines, roi=clamped, elapsed_ms=per_ms)
                results[orig_idx] = res
                self._roi_cache[ckey] = (done_b, res)
            while len(self._roi_cache) > self._roi_cache_max:
                self._roi_cache.popitem(last=False)

        return [r if r is not None else OcrResult("", 0.0, [], rois[i], 0.0) for i, r in enumerate(results)]

    def read_integer(self, frame: np.ndarray, roi: Tuple[int, int, int, int]) -> Tuple[Optional[int], OcrResult]:
        """讀取純整數 ROI（例如戰力 533,942,711，自動修正 OCR 將千分位逗號誤讀為句號的情況）。"""
        res = self.read_roi_text(frame, roi, single_line=True)
        digits = re.sub(r"[^\d]", "", res.text)
        if not digits:
            return None, res
        return int(digits), res

    def read_resource_number(self, frame: np.ndarray, roi: Tuple[int, int, int, int]) -> Tuple[Optional[int], OcrResult]:
        """讀取資源或鑽石數值 ROI（支援 3.6亿、103.7万、12.5M、850K 與千分位整數）。"""
        res = self.read_roi_text(frame, roi, single_line=True)
        cleaned = res.text.replace(",", "").replace(" ", "")
        m = re.search(r"(\d+(?:\.\d+)?)([kKwWmMbB千萬万億亿]?)", cleaned)
        if not m:
            return None, res
        num_val = float(m.group(1))
        unit = m.group(2)
        mult = self._UNIT_MULTIPLIERS.get(unit, 1.0)
        return int(round(num_val * mult)), res

    def read_ratio(self, frame: np.ndarray, roi: Tuple[int, int, int, int]) -> Tuple[Optional[Tuple[int, int]], OcrResult]:
        """讀取比例型數值 ROI（例如體力 160/200、建築或出征隊列 32/32）。"""
        res = self.read_roi_text(frame, roi, single_line=True)
        m = re.search(r"(\d+)\s*/\s*(\d+)", res.text.replace(",", ""))
        if not m:
            return None, res
        return (int(m.group(1)), int(m.group(2))), res

    def read_countdown_seconds(
        self, frame: np.ndarray, roi: Tuple[int, int, int, int]
    ) -> Tuple[Optional[int], OcrResult]:
        """讀取倒數時間 ROI（支援 DDd HH:MM:SS、HH:MM:SS 或 MM:SS），換算為總秒數。"""
        res = self.read_roi_text(frame, roi, single_line=True)
        txt = res.text.strip().replace("：", ":")
        days = 0
        dm = re.search(r"(\d+)\s*[dD天]", txt)
        if dm:
            days = int(dm.group(1))

        hms = re.search(r"(\d{1,2}):(\d{2}):(\d{2})", txt)
        if hms:
            total = days * 86400 + int(hms.group(1)) * 3600 + int(hms.group(2)) * 60 + int(hms.group(3))
            return total, res

        ms = re.search(r"(\d{1,2}):(\d{2})", txt)
        if ms:
            total = days * 86400 + int(ms.group(1)) * 60 + int(ms.group(2))
            return total, res

        return None, res

    def read_hud_integer(self, frame: np.ndarray, roi: Tuple[int, int, int, int]) -> Tuple[Optional[int], OcrResult]:
        """v6 極速 HUD 整數通道（體力等非鑽石 HUD）：優先走 ~0.5ms CCA 字形比對，低信心自動回退 PaddleOCR。"""
        if self.hud_digits.ready and frame is not None and frame.size > 0:
            crop, clamped = self.crop_roi(frame, roi)
            pred, sim, ms = self.hud_digits.recognize(crop, kind="integer")
            if pred is not None and pred.isdigit():
                self.hud_digit_hits += 1
                return int(pred), OcrResult(text=pred, confidence=sim, lines=[(pred, sim)], roi=clamped, elapsed_ms=ms)
            self.hud_digit_fallbacks += 1
        return self.read_integer(frame, roi)

    def read_hud_ratio(self, frame: np.ndarray, roi: Tuple[int, int, int, int]) -> Tuple[Optional[Tuple[int, int]], OcrResult]:
        """v6 極速 HUD 比例通道（例如佇列 32/32）：優先走 ~0.5ms CCA 字形比對，低信心自動回退 PaddleOCR。"""
        if self.hud_digits.ready and frame is not None and frame.size > 0:
            crop, clamped = self.crop_roi(frame, roi)
            pred, sim, ms = self.hud_digits.recognize(crop, kind="ratio")
            if pred is not None and "/" in pred:
                a, b = pred.split("/", 1)
                self.hud_digit_hits += 1
                return (int(a), int(b)), OcrResult(text=pred, confidence=sim, lines=[(pred, sim)], roi=clamped, elapsed_ms=ms)
            self.hud_digit_fallbacks += 1
        return self.read_ratio(frame, roi)

    def read_hud_countdown_seconds(
        self, frame: np.ndarray, roi: Tuple[int, int, int, int]
    ) -> Tuple[Optional[int], OcrResult]:
        """v6 極速 HUD 倒數通道（HH:MM:SS / MM:SS）：優先走 ~0.5ms CCA 字形比對，低信心自動回退 PaddleOCR。"""
        if self.hud_digits.ready and frame is not None and frame.size > 0:
            crop, clamped = self.crop_roi(frame, roi)
            pred, sim, ms = self.hud_digits.recognize(crop, kind="timer")
            if pred is not None:
                parts = [int(p) for p in pred.split(":")]
                total = (parts[0] * 3600 + parts[1] * 60 + parts[2]) if len(parts) == 3 else (parts[0] * 60 + parts[1])
                self.hud_digit_hits += 1
                return total, OcrResult(text=pred, confidence=sim, lines=[(pred, sim)], roi=clamped, elapsed_ms=ms)
            self.hud_digit_fallbacks += 1
        return self.read_countdown_seconds(frame, roi)

    def check_text_blacklisted(
        self,
        text: str,
        exempt_keywords: Optional[set[str]] = None,
        use_fuzzy: bool = True,
    ) -> Tuple[bool, str]:
        """三層高風險黑名單防線（精確繁簡正規化 -> 貨幣正則 -> RapidFuzz 抗 1 字 OCR 誤讀）。"""
        if not text:
            return False, ""
        norm_txt = self.normalize_zh(text)
        safe_exempt: set[str] = set()
        if exempt_keywords:
            for ex in exempt_keywords:
                nex = self.normalize_zh(ex)
                # 鑽石／現金／退盟／刪除／鑰匙等核心紅線永遠不可豁免！
                if nex and nex not in self._NEVER_EXEMPT_KEYS:
                    safe_exempt.add(nex)

        # 第 1 層：預正規化精確繁簡子字串比對（v6.42 AI1c：無豁免時走單趟 C 層編譯正則，快 3.24x、0/400 差異）
        if not safe_exempt and self._exact_blacklist_re is not None:
            m_ex = self._exact_blacklist_re.search(norm_txt)
            if m_ex is not None:
                return True, f"keyword:{self._exact_norm_to_kw[m_ex.group(0)]}"
        else:
            for kw, nkw in self._exact_blacklist_norms:
                if safe_exempt and nkw in safe_exempt:
                    continue
                if nkw in norm_txt:
                    return True, f"keyword:{kw}"

        # 第 2 層：真錢貨幣標價正規表示式（¥ / ￥ / NT$ / US$ / HK$，v6.42 AI1c 單趟聯合 C 正則）
        if self._combined_currency_re is not None:
            m_cur = self._combined_currency_re.search(text)
            if m_cur is not None:
                return True, f"regex:{m_cur.group(0)}"
        else:
            for rx in self.blacklist_regexes:
                m = rx.search(text)
                if m:
                    return True, f"regex:{m.group(0)}"

        # 第 3 層：v6 抗 1 字 OCR 誤讀防線（2 字形近誤讀表 ＋ v6.24 RapidFuzz C++ process.extractOne 單次掃描，提速 2.97x、0/200 誤差）
        if use_fuzzy:
            for typo, canonical in self._TWO_CHAR_TYPO_GUARD:
                if typo in norm_txt:
                    return True, f"fuzzy_2char:{canonical}({typo})"
            nt_len = len(norm_txt)
            if _rf_fuzz is not None and nt_len >= 3:
                if not safe_exempt and _rf_process is not None:
                    if self._fuzzy_3_nkw:
                        hit3 = _rf_process.extractOne(
                            norm_txt, self._fuzzy_3_nkw, scorer=_rf_fuzz.partial_ratio, processor=None, score_cutoff=80.0
                        )
                        if hit3 is not None:
                            return True, f"fuzzy:{self._fuzzy_3_orig[hit3[2]]}({hit3[1]:.0f})"
                    if self._fuzzy_4_nkw:
                        hit4 = _rf_process.extractOne(
                            norm_txt, self._fuzzy_4_nkw, scorer=_rf_fuzz.partial_ratio, processor=None, score_cutoff=75.0
                        )
                        if hit4 is not None:
                            # v6.41/v6.44 防誤殺：底部「聯盟」圖示被 OCR 讀為 'X 联盟'／'水 联盟' 等 <=3 字且完全不含「退／出／离／散」字元，免誤判退出聯盟
                            if not (
                                hit4[0] == "退出联盟"
                                and nt_len <= 3
                                and norm_txt.endswith("联盟")
                                and not any(c in norm_txt for c in ("退", "出", "离", "散"))
                            ):
                                return True, f"fuzzy:{self._fuzzy_4_orig[hit4[2]]}({hit4[1]:.0f})"
                    if nt_len >= 4 and self._fuzzy_5p_nkw:
                        hit5 = _rf_process.extractOne(
                            norm_txt, self._fuzzy_5p_nkw, scorer=_rf_fuzz.partial_ratio, processor=None, score_cutoff=75.0
                        )
                        if hit5 is not None and nt_len >= len(self._fuzzy_5p_nkw[hit5[2]]) - 1:
                            return True, f"fuzzy:{self._fuzzy_5p_orig[hit5[2]]}({hit5[1]:.0f})"
                else:
                    for orig_kw, nkw in self._fuzzy_blacklist_norms:
                        if nkw in safe_exempt:
                            continue
                        nkw_len = len(nkw)
                        if nt_len < nkw_len - 1:
                            continue
                        thresh = 80.0 if nkw_len == 3 else 75.0
                        score = float(_rf_fuzz.partial_ratio(nkw, norm_txt, score_cutoff=thresh))
                        if score >= thresh:
                            return True, f"fuzzy:{orig_kw}({score:.0f})"
        return False, ""

    def check_blacklist_in_roi(
        self,
        frame: np.ndarray,
        roi: Tuple[int, int, int, int],
        exempt_keywords: Optional[set[str]] = None,
    ) -> Tuple[bool, str, OcrResult]:
        """點擊前裁切按鈕局部 ROI 進行完整 OCR，檢查是否含高風險黑名單字樣（絕不略過完整 OCR）。"""
        ocr_res = self.read_roi_text(frame, roi, single_line=False)
        blocked, rule = self.check_text_blacklisted(ocr_res.text, exempt_keywords=exempt_keywords)
        return blocked, rule, ocr_res

    def check_disconnect_banner(
        self,
        frame: np.ndarray,
        dialog_roi: Tuple[int, int, int, int] = (120, 455, 480, 310),
    ) -> Tuple[bool, str, OcrResult]:
        """檢查畫面中央彈窗區域是否出現斷線或「其他裝置登入」提示（支援繁簡混雜正規化比對）。"""
        ocr_res = self.read_roi_text(frame, dialog_roi, single_line=False)
        norm_txt = self.normalize_zh(ocr_res.text)
        for kw in self.disconnect_keywords:
            if self.normalize_zh(kw) in norm_txt:
                return True, kw, ocr_res
        return False, "", ocr_res

    def detect_boxes_in_roi(
        self,
        frame: np.ndarray,
        roi: Tuple[int, int, int, int],
        min_conf: float = 0.65,
    ) -> list[OcrTextBox]:
        """在指定局部 ROI 內執行 det=True 文字框偵測，回傳轉換至 720x1280 全域座標的文字區塊清單。"""
        if frame is None or frame.size == 0:
            return []
        eng = self._ensure_engine()
        crop, (ox, oy, cw, ch) = self.crop_roi(frame, roi)
        pad = 6 if min(cw, ch) < 64 else 0
        inp = cv2.copyMakeBorder(crop, pad, pad, pad, pad, cv2.BORDER_REPLICATE) if pad > 0 else crop
        with self._ocr_lock:
            raw = eng.ocr(inp, det=True, rec=True, cls=False)
            self._shrink_paddle_memory(eng)
        boxes: list[OcrTextBox] = []
        if raw and raw[0]:
            for item in raw[0]:
                if not isinstance(item, (list, tuple)) or len(item) < 2:
                    continue
                pts, rec_pair = item[0], item[1]
                txt = str(rec_pair[0]).strip()
                conf = float(rec_pair[1])
                if not txt or conf < min_conf:
                    continue
                xs = [int(round(p[0])) - pad + ox for p in pts]
                ys = [int(round(p[1])) - pad + oy for p in pts]
                bx0, bx1 = max(0, min(xs)), max(xs)
                by0, by1 = max(0, min(ys)), max(ys)
                bw = max(1, bx1 - bx0)
                bh = max(1, by1 - by0)
                boxes.append(
                    OcrTextBox(
                        text=txt,
                        confidence=conf,
                        center=(bx0 + bw // 2, by0 + bh // 2),
                        bbox=(bx0, by0, bw, bh),
                    )
                )
        return boxes

    def find_colorful_button_boxes(
        self,
        frame: np.ndarray,
        search_roi: Tuple[int, int, int, int] = (20, 130, 680, 1110),
    ) -> list[Tuple[int, int, int, int]]:
        """C2 實測勝出方案（較全頁 OCR 快 22~664 倍）：
        以 1/2 降採樣 OpenCV HSV 在 < 2ms 內抓出子頁面上鮮豔可點擊的綠／藍／黃橙按鈕框，直接免疫灰色未達標按鈕！
        """
        if frame is None or frame.size == 0:
            return []
        fh, fw = frame.shape[:2]
        rx, ry, rw, rh = search_roi
        x0 = max(0, min(fw - 2, int(rx)))
        y0 = max(0, min(fh - 2, int(ry)))
        x1 = max(x0 + 2, min(fw, int(rx + rw)))
        y1 = max(y0 + 2, min(fh, int(ry + rh)))
        w_roi, h_roi = x1 - x0, y1 - y0
        sub = frame[y0:y1, x0:x1]
        sw, sh = max(1, w_roi // 2), max(1, h_roi // 2)
        # v6.29 Benchmark V3a：執行緒獨立預配置 dst= 緩衝區復用（零動態配置，快 1.37x、逐框完全恆等）
        tls = getattr(self, "_btn_buf_tls", None)
        if tls is None:
            tls = threading.local()
            self._btn_buf_tls = tls
        cache = getattr(tls, "bufs", None)
        if cache is None:
            cache = {}
            tls.bufs = cache
        bkey = (sh, sw)
        work = cache.get(bkey)
        if work is None:
            if len(cache) >= 8:
                cache.clear()
            work = (
                np.empty((sh, sw, 3), dtype=np.uint8),
                np.empty((sh, sw, 3), dtype=np.uint8),
                np.empty((sh, sw), dtype=np.uint8),
                np.empty((sh, sw), dtype=np.uint8),
            )
            cache[bkey] = work
        small_buf, hsv_buf, raw_buf, close_buf = work
        cv2.resize(sub, (sw, sh), dst=small_buf, interpolation=cv2.INTER_NEAREST)
        cv2.cvtColor(small_buf, cv2.COLOR_BGR2HSV, dst=hsv_buf)

        candidates: list[Tuple[int, int, int, int]] = []
        # v6.6 獨立純綠按鈕層（防與亮藍／黃底卡片融合）＋ 鮮豔啟用態按鈕層（綠／藍／黃橙）
        # v6.61 Benchmark BB1b：最小按鈕於 1/2 縮圖至少佔 184px，以 countNonZero < 120 跳過空／稀疏色層免跑閉運算與輪廓（2,357.66->2,222.93ms 快 1.06x、0 差）
        for lo, hi in ((self._BTN_G_LO, self._BTN_G_HI), (self._BTN_S_LO, self._BTN_S_HI)):
            cv2.inRange(hsv_buf, lo, hi, dst=raw_buf)
            if cv2.countNonZero(raw_buf) < 120:
                continue
            cv2.morphologyEx(raw_buf, cv2.MORPH_CLOSE, self._BTN_CLOSE_K, dst=close_buf)
            cnts, _ = cv2.findContours(close_buf, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            for c in cnts:
                bx, by, bw, bh = cv2.boundingRect(c)
                wf, hf = bw * 2, bh * 2
                if not (64 <= wf <= 360 and 24 <= hf <= 104):
                    continue
                aspect = float(wf) / float(max(1, hf))
                if not (1.35 <= aspect <= 6.5):
                    continue
                fill = float(cv2.contourArea(c)) / float(max(1, bw * bh))
                if fill < 0.48:
                    continue
                gx = max(0, x0 + bx * 2 - 4)
                gy = max(0, y0 + by * 2 - 4)
                gw = min(fw - gx, wf + 8)
                gh = min(fh - gy, hf + 8)
                cx, cy = gx + gw // 2, gy + gh // 2
                if any(abs(cx - (ex + ew // 2)) <= 24 and abs(cy - (ey + eh // 2)) <= 18 for ex, ey, ew, eh in candidates):
                    continue
                candidates.append((gx, gy, gw, gh))

        candidates.sort(key=lambda r: (r[1], r[0]))
        return candidates

    def detect_reward_modal(
        self,
        frame: np.ndarray,
        modal_roi: Tuple[int, int, int, int] = (90, 260, 540, 820),
    ) -> Tuple[str, Optional[Tuple[int, int]]]:
        """Tier 2 彈窗極速辨識（暗幕濾網 ＋ 白字閘門 ＋ 批次單行 OCR）：
        檢查畫面中央是否為免費領獎彈窗（如掛機收益、恭喜獲得），徹底根除明亮活動頁 1,062ms 無效 OCR 風暴！

        回傳：
            ('modal_claim_popup', (cx, cy))   -> 找到安全「領取／確定」按鈕座標
            ('congrats_dismiss_popup', None)  -> 偵測到「恭喜獲得／點擊空白處關閉」展示畫面
            ('', None)                        -> 非免費領獎彈窗（或含黑名單字樣）
        """
        if frame is None or frame.size == 0:
            return "", None

        fh, fw = frame.shape[:2]
        # 1. 先檢查彈窗下半部 (y >= 540) 是否存在鮮豔啟用態且含亮白文字的按鈕（< 2ms 濾除非文字色塊）
        mx, my, mw, mh = modal_roi
        lower_y = max(my, 540)
        lower_h = max(60, (my + mh) - lower_y)
        raw_boxes = self.find_colorful_button_boxes(frame, (mx, lower_y, mw, lower_h))
        btn_boxes = [
            b
            for b in raw_boxes[:6]
            if self.has_bright_text_pixels(frame[b[1] : b[1] + b[3], b[0] : b[0] + b[2]])
        ]

        if btn_boxes:
            batch_res = self.read_batch_single_line(frame, btn_boxes, min_conf=0.62)
            for (bx, by, bw, bh), res_btn in zip(btn_boxes, batch_res):
                raw_txt = res_btn.text.strip()
                if not raw_txt:
                    continue
                blocked_btn, _ = self.check_text_blacklisted(raw_txt)
                if blocked_btn:
                    continue
                nt = self.normalize_zh(raw_txt)
                # 嚴格安全紅線：絕不把通用「确定」鈕當成免費領獎彈窗點擊！（防誤點「使用确认：黄金钥匙 x10 / 花费钻石 / 退出联盟」等確認窗）
                if nt in ("领取", "全部领取", "免费领取", "一键领取"):
                    cx, cy = bx + bw // 2, by + bh // 2
                    # 1) 局部鄰域二次黑名單驗證（防按鈕旁標註鑽石／金額）
                    exp_roi = self.roi_around_point(
                        cx, cy, width=max(180, bw + 60), height=max(90, bh + 50), frame_size=(fw, fh)
                    )
                    nb_blocked, _, _ = self.check_blacklist_in_roi(frame, exp_roi)
                    if nb_blocked:
                        return "", None
                    # 2) 檢查按鈕上方完整彈窗標題與正文區，嚴防任何消耗鑰匙／鑽石／付費／退出確認窗偽裝！
                    body_y0 = max(180, by - 380)
                    body_h = max(120, by - body_y0)
                    body_roi = (70, body_y0, max(100, fw - 140), body_h)
                    body_blocked, _, body_res = self.check_blacklist_in_roi(frame, body_roi)
                    if body_blocked:
                        return "", None
                    body_nt = self.normalize_zh(body_res.text)
                    if any(
                        k in body_nt
                        for k in (
                            "使用确认",
                            "确定要使用",
                            "钥匙",
                            "消耗",
                            "花费",
                            "钻石",
                            "购买",
                            "充值",
                            "继续领取",
                            "存储",
                            "存入",
                            "退出",
                            "解散",
                            "删除",
                            "招募10",
                            "今日不再提示",
                        )
                    ):
                        return "", None
                    return "modal_claim_popup", (cx, cy)

        # 2. 暗幕前置濾網（< 0.1ms，v6.38 Benchmark AE3b：int(sum)/size 取代 .mean()，1,158.68->940.07ms 快 1.23x、誤差 0.0）：
        #    僅在畫面底部覆蓋深黑半透明遮罩（亮度 < 52）且含亮字時才檢「恭喜獲得／點擊空白處」，
        #    避免深色主題活動頁誤觸發，並用批次單行識別（禁止退回 det=True）壓低耗時！
        bot_patch = frame[min(fh - 1, 1100) : min(fh, 1260) : 4, 40 : max(44, fw - 40) : 4]
        bot_luma = (int(bot_patch.sum()) / float(bot_patch.size)) if bot_patch.size > 0 else 255.0
        if bot_luma < 52.0:
            strip_rois = [
                r
                for r in ((190, 200, 340, 56), (170, 1125, 380, 62))
                if self.has_bright_text_pixels(frame[r[1] : r[1] + r[3], r[0] : r[0] + r[2]], min_ratio=0.008)
            ]
            if strip_rois:
                for s_res in self.read_batch_single_line(frame, strip_rois, min_conf=0.58):
                    if s_res.text:
                        ns = self.normalize_zh(s_res.text)
                        if any(k in ns for k in ("恭喜获得", "获得奖励", "点击空白处", "点击任意位置")):
                            return "congrats_dismiss_popup", None

        return "", None
