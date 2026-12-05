"""第 1 級視覺辨識：OpenCV 固定解析度（720x1280）嚴格 ROI 模板比對與畫面錨點辨識。

設計規格（對應【一、2a】與【二、2~3】）：
1. 預設門檻 0.85，嚴格只裁切 templates.yaml 登記的 ROI (x, y, w, h) 小區塊比對，絕不掃描整張畫面。
2. 固定 720x1280（DPI 320），不做多尺度縮放比對。
3. 辨識目前所在畫面時，先檢查每個畫面的 1~2 個特徵小區塊（anchors），命中才做後續按鈕比對。
4. 全程使用 Path.read_bytes() + cv2.imdecode 載入圖片，避免 Windows 中文與方括號路徑失敗。
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional, Tuple

import cv2
import numpy as np
import yaml

from ..config_loader import PROJECT_ROOT
from .fast_features import classify_screen_category


@dataclass
class TemplateEntry:
    template_id: str
    path: Path
    roi: Tuple[int, int, int, int]  # (x, y, w, h)
    threshold: float = 0.85
    screen: str = ""
    description: str = ""
    mask_exclude_rects: list[Tuple[int, int, int, int]] = field(default_factory=list)
    green_mask: bool = False
    image_bgr: Optional[np.ndarray] = field(default=None, repr=False)
    image_gray: Optional[np.ndarray] = field(default=None, repr=False)
    image_gray_half: Optional[np.ndarray] = field(default=None, repr=False)
    image_gray_third: Optional[np.ndarray] = field(default=None, repr=False)
    image_gray_qtr: Optional[np.ndarray] = field(default=None, repr=False)
    mask_1c: Optional[np.ndarray] = field(default=None, repr=False)
    mask_3c: Optional[np.ndarray] = field(default=None, repr=False)
    mask_1c_half: Optional[np.ndarray] = field(default=None, repr=False)
    mean_gray: float = -1.0
    mean_gray_left: float = -1.0
    mean_gray_right: float = -1.0
    roi_area_ratio: float = 99.0


@dataclass
class ScreenSpec:
    screen_id: str
    anchors: list[str]
    min_anchors: int = 1
    priority: int = 100
    description: str = ""


@dataclass
class OcrRoiSpec:
    roi_id: str
    roi: Tuple[int, int, int, int]
    kind: str = "text"  # integer | resource | timer | ratio | text
    description: str = ""


@dataclass
class MatchResult:
    matched: bool
    template_id: str
    score: float
    center: Tuple[int, int]
    bbox: Tuple[int, int, int, int]  # (x, y, w, h) in full 720x1280 coordinates
    roi: Tuple[int, int, int, int]
    elapsed_ms: float


@dataclass
class ScreenMatch:
    screen_id: str  # 若無法辨識則回傳 'unknown'
    confidence: float
    matched_anchors: list[str]
    elapsed_ms: float

    @property
    def known(self) -> bool:
        return self.screen_id != "unknown"


def load_bgr_unicode(path: Path) -> Optional[np.ndarray]:
    """安全讀取含中文或方括號路徑的 PNG/JPG 圖檔為 OpenCV BGR 陣列。"""
    if not path.exists():
        return None
    raw = path.read_bytes()
    if not raw:
        return None
    arr = np.frombuffer(raw, dtype=np.uint8)
    return cv2.imdecode(arr, cv2.IMREAD_COLOR)


def load_template_with_mask(
    path: Path,
    mask_exclude_rects: Optional[list[Tuple[int, int, int, int]]] = None,
    green_mask: bool = False,
) -> Tuple[Optional[np.ndarray], Optional[np.ndarray]]:
    """載入模板並自動生成嚴格二值（0/255）遮罩（支援 RGBA 透明通道、MaaFramework 綠幕與宣告式排除框）。"""
    if not path.exists():
        return None, None
    raw = path.read_bytes()
    if not raw:
        return None, None
    arr = np.frombuffer(raw, dtype=np.uint8)
    img_raw = cv2.imdecode(arr, cv2.IMREAD_UNCHANGED)
    if img_raw is None or img_raw.size == 0:
        return None, None

    mask: Optional[np.ndarray] = None
    if img_raw.ndim == 3 and img_raw.shape[2] == 4:
        img_bgr = img_raw[:, :, :3].copy()
        alpha = img_raw[:, :, 3]
        # v6.58 Benchmark AY4a：單趟 cv2.threshold + cv2.countNonZero 取代 np.where(...).astype(uint8)（1,776.81->136.45ms 快 13.02x、0 像素差）
        _, alpha_bin = cv2.threshold(alpha, 127, 255, cv2.THRESH_BINARY)
        if cv2.countNonZero(alpha_bin) < alpha.size:
            mask = alpha_bin
    elif img_raw.ndim == 2:
        img_bgr = cv2.cvtColor(img_raw, cv2.COLOR_GRAY2BGR)
    else:
        img_bgr = img_raw

    th, tw = img_bgr.shape[:2]
    if green_mask:
        g_bg = (img_bgr[:, :, 0] <= 10) & (img_bgr[:, :, 1] >= 245) & (img_bgr[:, :, 2] <= 10)
        if int(np.count_nonzero(g_bg)) > 0:
            if mask is None:
                mask = np.full((th, tw), 255, dtype=np.uint8)
            mask[g_bg] = 0

    if mask_exclude_rects:
        if mask is None:
            mask = np.full((th, tw), 255, dtype=np.uint8)
        for ex, ey, ew, eh in mask_exclude_rects:
            x0 = max(0, min(tw, int(ex)))
            y0 = max(0, min(th, int(ey)))
            x1 = max(x0, min(tw, int(ex + ew)))
            y1 = max(y0, min(th, int(ey + eh)))
            if x1 > x0 and y1 > y0:
                mask[y0:y1, x0:x1] = 0

    # 若遮罩覆蓋整張圖或未排除任何像素則視為無遮罩（避免 OpenCV 除零或白做遮罩開銷）
    if mask is not None:
        nz = cv2.countNonZero(mask)
        if nz == 0 or nz == (th * tw):
            mask = None

    return img_bgr, mask


def _safe_match_template(
    src: np.ndarray,
    tpl: np.ndarray,
    mask: Optional[np.ndarray] = None,
) -> Tuple[float, Tuple[int, int]]:
    """封裝 OpenCV 4.10 cv2.matchTemplate，對帶遮罩比對強制防呆 NaN/Inf（v6.36 AC2a checkRange 1.56x + v6.59 AZ2b patchNaNs 2.74x、0 誤差）。"""
    if mask is not None:
        res = cv2.matchTemplate(src, tpl, cv2.TM_CCOEFF_NORMED, mask=mask)
        if not cv2.checkRange(res, quiet=True)[0]:
            cv2.patchNaNs(res, 0.0)
            min_val, max_val, _, max_loc = cv2.minMaxLoc(res)
            if not (np.isfinite(min_val) and np.isfinite(max_val)):
                res = np.nan_to_num(res, nan=0.0, posinf=0.0, neginf=0.0)
                _, max_val, _, max_loc = cv2.minMaxLoc(res)
        else:
            _, max_val, _, max_loc = cv2.minMaxLoc(res)
    else:
        res = cv2.matchTemplate(src, tpl, cv2.TM_CCOEFF_NORMED)
        _, max_val, _, max_loc = cv2.minMaxLoc(res)
    val = float(max_val)
    if not np.isfinite(val):
        val = 0.0
    return val, (int(max_loc[0]), int(max_loc[1]))


class RoiTemplateMatcher:
    """管理 templates.yaml 並執行微秒～毫秒級局部 ROI 模板比對（支援宣告式遮罩與四區色彩預篩）。"""

    # 經 687 張真實凍結截圖驗證 100.0% 零誤剪枝之安全色彩大類表
    _DARK_MODAL_ONLY_SCREENS = frozenset(
        {
            "exit_confirm_dialog",
            "network_reconnect_dialog",
            "pet_skill_popup",
            "tech_donate_popup",
            "explore_idle_popup",
            "diamond_donate_confirm_popup",
            "sweep_reward_popup",
            "pet_chest_done_popup",
            "ally_treasure_popup",
            "congrats_dismiss_popup",
            "daily_missions_screen",
        }
    )
    _BRIGHT_CITY_ONLY_SCREENS = frozenset(
        {
            "main_city",
            "world_map",
            "left_sidebar",
            "building_survivor_popup",
            "furnace_control_panel",
            "world_search_panel",
        }
    )
    _BLUE_HEADER_SUBPAGES = frozenset(
        {
            "alliance_menu",
            "alliance_help_screen",
            "alliance_tech_screen",
            "alliance_chest_screen",
            "alliance_manage_deny_screen",
            "mail_screen",
            "heroes_screen",
            "explore_screen",
            "research_tree_screen",
        }
    )

    def __init__(
        self,
        templates_yaml: Optional[Path] = None,
        default_threshold: float = 0.85,
        project_root: Optional[Path] = None,
        logger: Optional[logging.Logger] = None,
    ) -> None:
        self.root = project_root or PROJECT_ROOT
        self.yaml_path = templates_yaml or (self.root / "templates.yaml")
        self.default_threshold = float(default_threshold)
        self.log = logger or logging.getLogger("wos_bot.vision.matcher")

        self.templates: dict[str, TemplateEntry] = {}
        self.screens: list[ScreenSpec] = []
        self._screens_by_id: dict[str, ScreenSpec] = {}
        self._overlay_screens: list[ScreenSpec] = []
        self._peer_screens_by_id: dict[str, ScreenSpec] = {}
        self._non_overlay_screens: list[ScreenSpec] = []
        self.ocr_rois: dict[str, OcrRoiSpec] = {}
        self.target_size: Tuple[int, int] = (720, 1280)
        self._last_known_screen: str = "main_city"
        self._cache_digest: bytes = b""
        self._cache_screen_match: Optional[ScreenMatch] = None
        # v6.41 AH2a + v6.65 BF1a + v6.66 Benchmark BG1a：預配置灰階、0.33x、積分圖與靜態 1D 亮度閘門表（亮度閘門提速 3.86x、0/552 差異）
        self._gray_buf: Optional[np.ndarray] = None
        self._g3_buf: Optional[np.ndarray] = None
        self._g3_ii_buf: Optional[np.ndarray] = None
        self._g3_ii_mv: Optional[memoryview] = None
        self._g3_ii_flat_mv: Optional[memoryview] = None
        self._ii_gate_shape: Tuple[int, int] = (0, 0)
        self._screen_anchor_gates: dict[str, list[Tuple[str, Optional[TemplateEntry], Any]]] = {}

        if self.yaml_path.exists():
            self.reload()

    def reload(self) -> None:
        """重新載入 templates.yaml 與所有存在的小圖快取（含灰階預快取與索引預建加速）。"""
        self._cache_digest = b""
        self._cache_screen_match = None
        if not self.yaml_path.exists():
            self.templates.clear()
            self.screens.clear()
            self._screens_by_id.clear()
            self._overlay_screens.clear()
            self._peer_screens_by_id.clear()
            self._non_overlay_screens.clear()
            self.ocr_rois.clear()
            return

        data: dict[str, Any] = yaml.safe_load(self.yaml_path.read_text(encoding="utf-8")) or {}
        res_cfg = data.get("resolution") or {}
        self.target_size = (
            int(res_cfg.get("width", 720)),
            int(res_cfg.get("height", 1280)),
        )

        new_templates: dict[str, TemplateEntry] = {}
        for tpl_id, item in (data.get("templates") or {}).items():
            rel_path = str(item.get("path", "")).strip()
            full_path = (self.root / rel_path) if rel_path else Path()
            roi_raw = item.get("roi") or [0, 0, 0, 0]
            if len(roi_raw) != 4:
                raise ValueError(f"模板 {tpl_id} 的 ROI 格式錯誤（需為 [x, y, w, h]）：{roi_raw}")
            roi_tuple = (int(roi_raw[0]), int(roi_raw[1]), int(roi_raw[2]), int(roi_raw[3]))
            thresh = float(item.get("threshold", self.default_threshold))
            raw_excl = item.get("mask_exclude_rects") or []
            excl_rects: list[Tuple[int, int, int, int]] = [
                (int(r[0]), int(r[1]), int(r[2]), int(r[3]))
                for r in raw_excl
                if isinstance(r, (list, tuple)) and len(r) == 4
            ]
            use_green_mask = bool(item.get("green_mask", False))
            img, mask_1c = (
                load_template_with_mask(full_path, mask_exclude_rects=excl_rects, green_mask=use_green_mask)
                if rel_path
                else (None, None)
            )
            img_gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if img is not None else None
            img_gray_half = (
                cv2.resize(img_gray, (img_gray.shape[1] // 2, img_gray.shape[0] // 2), interpolation=cv2.INTER_AREA)
                if (img_gray is not None and img_gray.shape[0] >= 16 and img_gray.shape[1] >= 16)
                else None
            )
            # v6.11 實測勝出：0.33x INTER_AREA 單層粗金字塔覆蓋 111/111 非遮罩模板（9 相移壓測 0 失誤、最小邊距 +0.230、粗篩提速 2.12x）
            img_gray_third = (
                cv2.resize(img_gray, (img_gray.shape[1] // 3, img_gray.shape[0] // 3), interpolation=cv2.INTER_AREA)
                if (mask_1c is None and img_gray is not None and img_gray.shape[0] // 3 >= 6 and img_gray.shape[1] // 3 >= 8)
                else None
            )
            img_gray_qtr = (
                cv2.resize(
                    img_gray_half,
                    (img_gray_half.shape[1] // 2, img_gray_half.shape[0] // 2),
                    interpolation=cv2.INTER_AREA,
                )
                if (mask_1c is None and img_gray_half is not None and img_gray_half.shape[0] >= 16 and img_gray_half.shape[1] >= 16)
                else None
            )
            mask_3c = cv2.merge([mask_1c, mask_1c, mask_1c]) if mask_1c is not None else None
            mask_1c_half = None
            if mask_1c is not None and img_gray_half is not None:
                mh_raw = cv2.resize(
                    mask_1c,
                    (img_gray_half.shape[1], img_gray_half.shape[0]),
                    interpolation=cv2.INTER_NEAREST,
                )
                _, mh_bin = cv2.threshold(mh_raw, 127, 255, cv2.THRESH_BINARY)
                if cv2.countNonZero(mh_bin) >= 16:
                    mask_1c_half = mh_bin

            mean_gray_val = -1.0
            mean_gray_l = -1.0
            mean_gray_r = -1.0
            roi_ratio_val = 99.0
            if img_gray is not None and img is not None:
                if mask_1c is not None:
                    unmasked_pts = img_gray[mask_1c > 127]
                    mean_gray_val = float(unmasked_pts.mean()) if unmasked_pts.size > 0 else float(img_gray.mean())
                else:
                    mean_gray_val = float(img_gray.mean())
                    mid_x = img_gray.shape[1] // 2
                    if mid_x > 0 and mid_x < img_gray.shape[1]:
                        mean_gray_l = float(img_gray[:, :mid_x].mean())
                        mean_gray_r = float(img_gray[:, mid_x:].mean())
                roi_ratio_val = float(roi_tuple[2] * roi_tuple[3]) / float(max(1, img.shape[0] * img.shape[1]))

            new_templates[tpl_id] = TemplateEntry(
                template_id=tpl_id,
                path=full_path,
                roi=roi_tuple,
                threshold=thresh,
                screen=str(item.get("screen", "")),
                description=str(item.get("description", "")),
                mask_exclude_rects=excl_rects,
                green_mask=use_green_mask,
                image_bgr=img,
                image_gray=img_gray,
                image_gray_half=img_gray_half,
                image_gray_third=img_gray_third,
                image_gray_qtr=img_gray_qtr,
                mask_1c=mask_1c,
                mask_3c=mask_3c,
                mask_1c_half=mask_1c_half,
                mean_gray=mean_gray_val,
                mean_gray_left=mean_gray_l,
                mean_gray_right=mean_gray_r,
                roi_area_ratio=roi_ratio_val,
            )

        new_screens: list[ScreenSpec] = []
        for scr_id, s_item in (data.get("screens") or {}).items():
            anchors = [str(a) for a in (s_item.get("anchors") or [])]
            min_anc = int(s_item.get("min_anchors", max(1, len(anchors))))
            prio = int(s_item.get("priority", 100))
            new_screens.append(
                ScreenSpec(
                    screen_id=scr_id,
                    anchors=anchors,
                    min_anchors=min_anc,
                    priority=prio,
                    description=str(s_item.get("description", "")),
                )
            )
        new_screens.sort(key=lambda s: s.priority)

        new_ocr_rois: dict[str, OcrRoiSpec] = {}
        for r_id, r_item in (data.get("ocr_rois") or {}).items():
            r_raw = r_item.get("roi") or [0, 0, 0, 0]
            if len(r_raw) == 4:
                new_ocr_rois[r_id] = OcrRoiSpec(
                    roi_id=r_id,
                    roi=(int(r_raw[0]), int(r_raw[1]), int(r_raw[2]), int(r_raw[3])),
                    kind=str(r_item.get("kind", "text")),
                    description=str(r_item.get("description", "")),
                )

        self.templates = new_templates
        self.screens = new_screens
        self._screens_by_id = {s.screen_id: s for s in new_screens}
        self._overlay_screens = [s for s in new_screens if s.priority < 20]
        self._peer_screens_by_id = {s.screen_id: s for s in new_screens if s.priority == 20}
        self._non_overlay_screens = [s for s in new_screens if s.priority >= 20]
        self.ocr_rois = new_ocr_rois
        self._ii_gate_shape = (0, 0)
        self._screen_anchor_gates = {}

    def _rebuild_ii_gates(self, g3_w: int, g3_h: int) -> None:
        """預計算每個畫面錨點於 (g3_w, g3_h) 積分圖之靜態 1D 偏移量與倒數（v6.66 Benchmark BG1a：5,490.42->1,420.83ms 快 3.86x、0/552 差異）。"""
        ii_stride = g3_w + 1
        gates_by_scr: dict[str, list[Tuple[str, Optional[TemplateEntry], Any]]] = {}
        for scr in self.screens:
            anc_list: list[Tuple[str, Optional[TemplateEntry], Any]] = []
            for anc_id in scr.anchors:
                ent = self.templates.get(anc_id)
                gate = None
                if ent is not None and ent.mean_gray >= 0.0 and ent.roi_area_ratio <= 3.5:
                    rx, ry, rw, rh = ent.roi
                    tx0 = max(0, min(g3_w - 1, rx // 3))
                    ty0 = max(0, min(g3_h - 1, ry // 3))
                    tx1 = min(g3_w, (rx + rw + 2) // 3)
                    ty1 = min(g3_h, (ry + rh + 2) // 3)
                    if tx1 > tx0 and ty1 > ty0:
                        o00 = ty0 * ii_stride + tx0
                        o01 = ty0 * ii_stride + tx1
                        o10 = ty1 * ii_stride + tx0
                        o11 = ty1 * ii_stride + tx1
                        inv_a = 1.0 / float((tx1 - tx0) * (ty1 - ty0))
                        lcut = 70.0 if ent.roi_area_ratio <= 2.5 else 80.0
                        lr = None
                        if ent.roi_area_ratio <= 2.2 and ent.mean_gray_left >= 0.0:
                            mx = (tx0 + tx1) // 2
                            if mx > tx0 and tx1 > mx:
                                dh = ty1 - ty0
                                lr = (
                                    ty0 * ii_stride + mx,
                                    ty1 * ii_stride + mx,
                                    1.0 / float((mx - tx0) * dh),
                                    1.0 / float((tx1 - mx) * dh),
                                    ent.mean_gray_left,
                                    ent.mean_gray_right,
                                )
                        gate = (o00, o01, o10, o11, inv_a, ent.mean_gray, lcut, lr)
                anc_list.append((anc_id, ent, gate))
            gates_by_scr[scr.screen_id] = anc_list
        self._screen_anchor_gates = gates_by_scr
        self._ii_gate_shape = (g3_w, g3_h)

    def match_one(
        self,
        frame: np.ndarray,
        template_id: str,
        threshold_override: Optional[float] = None,
        frame_gray: Optional[np.ndarray] = None,
        frame_gray_half: Optional[np.ndarray] = None,
        frame_gray_qtr: Optional[np.ndarray] = None,
        frame_gray_third: Optional[np.ndarray] = None,
        use_mask: bool = True,
        sub_gray_pre: Optional[np.ndarray] = None,
    ) -> MatchResult:
        """三階段極速比對：0.33x INTER_AREA 單層粗篩（無遮罩全覆蓋）-> 完整灰階定位 -> ±2px 局部 3 通道 BGR 精檢。"""
        t0 = time.perf_counter()
        entry = self.templates.get(template_id)
        if entry is None:
            return MatchResult(
                matched=False,
                template_id=template_id,
                score=0.0,
                center=(0, 0),
                bbox=(0, 0, 0, 0),
                roi=(0, 0, 0, 0),
                elapsed_ms=(time.perf_counter() - t0) * 1000.0,
            )

        if entry.image_bgr is None and entry.path.exists():
            entry.image_bgr, entry.mask_1c = load_template_with_mask(
                entry.path,
                mask_exclude_rects=entry.mask_exclude_rects,
                green_mask=entry.green_mask,
            )
            if entry.image_bgr is not None:
                entry.image_gray = cv2.cvtColor(entry.image_bgr, cv2.COLOR_BGR2GRAY)
                if entry.image_gray.shape[0] >= 16 and entry.image_gray.shape[1] >= 16:
                    entry.image_gray_half = cv2.resize(
                        entry.image_gray,
                        (entry.image_gray.shape[1] // 2, entry.image_gray.shape[0] // 2),
                        interpolation=cv2.INTER_AREA,
                    )
                if entry.mask_1c is not None:
                    entry.mask_3c = cv2.merge([entry.mask_1c, entry.mask_1c, entry.mask_1c])
                    if entry.image_gray_half is not None:
                        mh = cv2.resize(
                            entry.mask_1c,
                            (entry.image_gray_half.shape[1], entry.image_gray_half.shape[0]),
                            interpolation=cv2.INTER_NEAREST,
                        )
                        _, mh_bin = cv2.threshold(mh, 127, 255, cv2.THRESH_BINARY)
                        if cv2.countNonZero(mh_bin) >= 16:
                            entry.mask_1c_half = mh_bin

        tpl = entry.image_bgr
        if tpl is None or frame is None or frame.size == 0:
            return MatchResult(
                matched=False,
                template_id=template_id,
                score=0.0,
                center=(0, 0),
                bbox=(0, 0, 0, 0),
                roi=entry.roi,
                elapsed_ms=(time.perf_counter() - t0) * 1000.0,
            )
        if entry.image_gray is None:
            entry.image_gray = cv2.cvtColor(tpl, cv2.COLOR_BGR2GRAY)
            if entry.image_gray.shape[0] >= 16 and entry.image_gray.shape[1] >= 16:
                entry.image_gray_half = cv2.resize(
                    entry.image_gray,
                    (entry.image_gray.shape[1] // 2, entry.image_gray.shape[0] // 2),
                    interpolation=cv2.INTER_AREA,
                )

        fh, fw = frame.shape[:2]
        rx, ry, rw, rh = entry.roi
        x0 = max(0, min(fw - 1, rx))
        y0 = max(0, min(fh - 1, ry))
        x1 = max(x0 + 1, min(fw, rx + rw))
        y1 = max(y0 + 1, min(fh, ry + rh))

        sub = frame[y0:y1, x0:x1]
        th, tw = tpl.shape[:2]
        if sub.shape[0] < th or sub.shape[1] < tw:
            return MatchResult(
                matched=False,
                template_id=template_id,
                score=0.0,
                center=(0, 0),
                bbox=(0, 0, 0, 0),
                roi=(x0, y0, x1 - x0, y1 - y0),
                elapsed_ms=(time.perf_counter() - t0) * 1000.0,
            )

        thresh = float(threshold_override if threshold_override is not None else entry.threshold)
        m1c = entry.mask_1c if use_mask else None
        m3c = entry.mask_3c if use_mask else None
        m1c_h = entry.mask_1c_half if use_mask else None

        # 第零階段：v6.11 0.33x INTER_AREA 單層抗混疊粗篩（覆蓋 111/111 非遮罩模板，9 相移 0 失誤、0/115 漏判、粗篩提速 2.12x！）
        coarse_loc: Optional[Tuple[int, int]] = None
        coarse_unmasked_loc: Optional[Tuple[int, int]] = None
        # v6.68 Benchmark BI2a：復用 matches_screen 已轉好的局部灰階 ROI，消除 40Hz 輪詢重複 BGR2GRAY（3,381.99->2,782.48ms 快 1.22x、0/96 差異）
        sub_gray_cached: Optional[np.ndarray] = (
            sub_gray_pre if (sub_gray_pre is not None and sub_gray_pre.shape[:2] == sub.shape[:2]) else None
        )
        passed_third = False
        if m1c_h is None and entry.image_gray_third is not None and frame_gray_third is not None:
            t3h, t3w = entry.image_gray_third.shape[:2]
            tx0, ty0 = x0 // 3, y0 // 3
            tx1 = min(frame_gray_third.shape[1], (x1 + 2) // 3)
            ty1 = min(frame_gray_third.shape[0], (y1 + 2) // 3)
            sub_3 = frame_gray_third[ty0:ty1, tx0:tx1]
            if sub_3.shape[0] >= t3h and sub_3.shape[1] >= t3w:
                # v6.22 Benchmark O2：cv2.minMaxLoc 單次 C++ 掃描取代雙次 NumPy max/min（快 2.10x、0/1000 誤差）
                _mn3, _mx3, _, _ = cv2.minMaxLoc(sub_3)
                if _mn3 == _mx3:
                    return MatchResult(
                        matched=False,
                        template_id=template_id,
                        score=0.0,
                        center=(x0 + tw // 2, y0 + th // 2),
                        bbox=(x0, y0, tw, th),
                        roi=(x0, y0, x1 - x0, y1 - y0),
                        elapsed_ms=(time.perf_counter() - t0) * 1000.0,
                    )
                t3_val, t3_loc = _safe_match_template(sub_3, entry.image_gray_third, mask=None)
                # v6.16 實測勝出 (Benchmark I4b)：200 張實圖最差 TP 落差僅 -0.076、9 相移最差 -0.120，
                # 將 0.33x 級聯門檻由 thr-0.35 收緊至 thr-0.22（保留 +0.144 實測安全邊距、0/200 誤判），攔下頂部藍條回退 1.0x 提速 1.41x！
                if t3_val < (thresh - 0.22):
                    gx = x0 + t3_loc[0] * 3
                    gy = y0 + t3_loc[1] * 3
                    return MatchResult(
                        matched=False,
                        template_id=template_id,
                        score=t3_val,
                        center=(gx + tw // 2, gy + th // 2),
                        bbox=(gx, gy, tw, th),
                        roi=(x0, y0, x1 - x0, y1 - y0),
                        elapsed_ms=(time.perf_counter() - t0) * 1000.0,
                    )
                passed_third = True

        if (not passed_third) and entry.image_gray_half is not None:
            if frame_gray_half is not None:
                hx0, hy0 = x0 // 2, y0 // 2
                hx1, hy1 = min(frame_gray_half.shape[1], (x1 + 1) // 2), min(frame_gray_half.shape[0], (y1 + 1) // 2)
                sub_h = frame_gray_half[hy0:hy1, hx0:hx1]
                # 無遮罩中大型模板備援 1/4 INTER_AREA 初篩（未提供 frame_gray_third 時）
                if m1c_h is None and entry.image_gray_qtr is not None and frame_gray_qtr is not None:
                    qth, qtw = entry.image_gray_qtr.shape[:2]
                    qx0, qy0 = x0 // 4, y0 // 4
                    qx1 = min(frame_gray_qtr.shape[1], (x1 + 3) // 4)
                    qy1 = min(frame_gray_qtr.shape[0], (y1 + 3) // 4)
                    sub_q = frame_gray_qtr[qy0:qy1, qx0:qx1]
                    if sub_q.shape[0] >= qth and sub_q.shape[1] >= qtw:
                        _mnq, _mxq, _, _ = cv2.minMaxLoc(sub_q)
                        if _mnq == _mxq:
                            return MatchResult(
                                matched=False,
                                template_id=template_id,
                                score=0.0,
                                center=(x0 + tw // 2, y0 + th // 2),
                                bbox=(x0, y0, tw, th),
                                roi=(x0, y0, x1 - x0, y1 - y0),
                                elapsed_ms=(time.perf_counter() - t0) * 1000.0,
                            )
                        q_val, q_loc = _safe_match_template(sub_q, entry.image_gray_qtr, mask=None)
                        if q_val < (thresh - 0.30):
                            gx = x0 + q_loc[0] * 4
                            gy = y0 + q_loc[1] * 4
                            return MatchResult(
                                matched=False,
                                template_id=template_id,
                                score=q_val,
                                center=(gx + tw // 2, gy + th // 2),
                                bbox=(gx, gy, tw, th),
                                roi=(x0, y0, x1 - x0, y1 - y0),
                                elapsed_ms=(time.perf_counter() - t0) * 1000.0,
                            )
            elif m1c_h is not None and (th * tw) >= 2400:
                # 單獨呼叫 match_one 遇到帶遮罩大模板（如 btn_march_send_stamina）時，即時降採樣 ROI 避免空間域 44ms 慢掃
                if sub_gray_cached is not None:
                    sub_gray_cur = sub_gray_cached
                elif frame_gray is not None and frame_gray.shape[:2] == (fh, fw):
                    sub_gray_cur = frame_gray[y0:y1, x0:x1]
                else:
                    sub_gray_cur = cv2.cvtColor(sub, cv2.COLOR_BGR2GRAY)
                sub_gray_cached = sub_gray_cur
                sh_w, sh_h = sub_gray_cur.shape[1] // 2, sub_gray_cur.shape[0] // 2
                sub_h = (
                    cv2.resize(sub_gray_cur, (sh_w, sh_h), interpolation=cv2.INTER_AREA)
                    if (sh_w >= entry.image_gray_half.shape[1] and sh_h >= entry.image_gray_half.shape[0])
                    else None
                )
            elif (
                m1c is None
                and frame_gray_third is None
                and (sub.shape[0] * sub.shape[1]) >= 16000
                and (sub.shape[0] * sub.shape[1]) >= int(th * tw * 2.5)
            ):
                # v6.45 Benchmark AL2a：獨立呼叫 match_one 寬 ROI 啟用 0.5x 粗到細金字塔（28 寬模板實測快 3.67x、0 漏判誤判、0 偏移）
                if sub_gray_cached is not None:
                    sub_gray_cur = sub_gray_cached
                elif frame_gray is not None and frame_gray.shape[:2] == (fh, fw):
                    sub_gray_cur = frame_gray[y0:y1, x0:x1]
                else:
                    sub_gray_cur = cv2.cvtColor(sub, cv2.COLOR_BGR2GRAY)
                sub_gray_cached = sub_gray_cur
                sh_w, sh_h = sub_gray_cur.shape[1] // 2, sub_gray_cur.shape[0] // 2
                sub_h = (
                    cv2.resize(sub_gray_cur, (sh_w, sh_h), interpolation=cv2.INTER_AREA)
                    if (sh_w >= entry.image_gray_half.shape[1] and sh_h >= entry.image_gray_half.shape[0])
                    else None
                )
            else:
                sub_h = None

            if sub_h is not None:
                hth, htw = entry.image_gray_half.shape[:2]
                if sub_h.shape[0] >= hth and sub_h.shape[1] >= htw:
                    _mnh, _mxh, _, _ = cv2.minMaxLoc(sub_h)
                    if _mnh == _mxh:
                        return MatchResult(
                            matched=False,
                            template_id=template_id,
                            score=0.0,
                            center=(x0 + tw // 2, y0 + th // 2),
                            bbox=(x0, y0, tw, th),
                            roi=(x0, y0, x1 - x0, y1 - y0),
                            elapsed_ms=(time.perf_counter() - t0) * 1000.0,
                        )
                    h_val, h_loc = _safe_match_template(sub_h, entry.image_gray_half, mask=m1c_h)
                    half_margin = 0.20 if m1c_h is not None else 0.25
                    if h_val < (thresh - half_margin):
                        gx = x0 + h_loc[0] * 2
                        gy = y0 + h_loc[1] * 2
                        return MatchResult(
                            matched=False,
                            template_id=template_id,
                            score=h_val,
                            center=(gx + tw // 2, gy + th // 2),
                            bbox=(gx, gy, tw, th),
                            roi=(x0, y0, x1 - x0, y1 - y0),
                            elapsed_ms=(time.perf_counter() - t0) * 1000.0,
                        )
                    if m1c_h is not None:
                        coarse_loc = (h_loc[0] * 2, h_loc[1] * 2)
                    elif sub_gray_cached is not None:
                        coarse_unmasked_loc = (h_loc[0] * 2, h_loc[1] * 2)

        # 第一階段：單通道灰階快速剔除（帶遮罩大模板若有半尺度粗定位，改跑 ±4px 局部精檢，從 44ms 降至 ~3ms！）
        if m3c is not None and (th * tw) >= 2400 and coarse_loc is not None:
            px0 = max(0, coarse_loc[0] - 4)
            py0 = max(0, coarse_loc[1] - 4)
            px1 = min(sub.shape[1], coarse_loc[0] + tw + 4)
            py1 = min(sub.shape[0], coarse_loc[1] + th + 4)
            local_sub = sub[py0:py1, px0:px1]
            if local_sub.shape[0] >= th and local_sub.shape[1] >= tw:
                score, loc_local = _safe_match_template(local_sub, tpl, mask=m3c)
                max_loc = (px0 + loc_local[0], py0 + loc_local[1])
            else:
                score, max_loc = _safe_match_template(sub, tpl, mask=m3c)
        else:
            if sub_gray_cached is not None:
                sub_gray = sub_gray_cached
            elif frame_gray is not None and frame_gray.shape[:2] == (fh, fw):
                sub_gray = frame_gray[y0:y1, x0:x1]
            else:
                sub_gray = cv2.cvtColor(sub, cv2.COLOR_BGR2GRAY)
            _mng, _mxg, _, _ = cv2.minMaxLoc(sub_gray)
            if _mng == _mxg:
                return MatchResult(
                    matched=False,
                    template_id=template_id,
                    score=0.0,
                    center=(x0 + tw // 2, y0 + th // 2),
                    bbox=(x0, y0, tw, th),
                    roi=(x0, y0, x1 - x0, y1 - y0),
                    elapsed_ms=(time.perf_counter() - t0) * 1000.0,
                )

            if coarse_unmasked_loc is not None:
                cx0 = max(0, coarse_unmasked_loc[0] - 8)
                cy0 = max(0, coarse_unmasked_loc[1] - 8)
                cx1 = min(sub_gray.shape[1], coarse_unmasked_loc[0] + tw + 8)
                cy1 = min(sub_gray.shape[0], coarse_unmasked_loc[1] + th + 8)
                loc_g = sub_gray[cy0:cy1, cx0:cx1]
                if loc_g.shape[0] >= th and loc_g.shape[1] >= tw:
                    g_val, g_loc_rel = _safe_match_template(loc_g, entry.image_gray, mask=None)
                    g_loc = (cx0 + g_loc_rel[0], cy0 + g_loc_rel[1])
                else:
                    g_val, g_loc = _safe_match_template(sub_gray, entry.image_gray, mask=m1c)
            else:
                g_val, g_loc = _safe_match_template(sub_gray, entry.image_gray, mask=m1c)
            if g_val < (thresh - 0.14):
                gx = x0 + g_loc[0]
                gy = y0 + g_loc[1]
                return MatchResult(
                    matched=False,
                    template_id=template_id,
                    score=g_val,
                    center=(gx + tw // 2, gy + th // 2),
                    bbox=(gx, gy, tw, th),
                    roi=(x0, y0, x1 - x0, y1 - y0),
                    elapsed_ms=(time.perf_counter() - t0) * 1000.0,
                )

            # 第二階段：精確 3 通道 BGR 驗證（統一於第一階段完整灰階峰值 g_loc ±2px 局部精檢，避免全 ROI 重掃 3 通道！）
            px0 = max(0, g_loc[0] - 2)
            py0 = max(0, g_loc[1] - 2)
            px1 = min(sub.shape[1], g_loc[0] + tw + 2)
            py1 = min(sub.shape[0], g_loc[1] + th + 2)
            local_sub = sub[py0:py1, px0:px1]
            if local_sub.shape[0] >= th and local_sub.shape[1] >= tw:
                score, loc_local = _safe_match_template(local_sub, tpl, mask=m3c)
                max_loc = (px0 + loc_local[0], py0 + loc_local[1])
            else:
                score, max_loc = _safe_match_template(sub, tpl, mask=m3c)

        gx = x0 + max_loc[0]
        gy = y0 + max_loc[1]
        cx = gx + tw // 2
        cy = gy + th // 2
        elapsed_ms = (time.perf_counter() - t0) * 1000.0

        return MatchResult(
            matched=(score >= thresh),
            template_id=template_id,
            score=score,
            center=(cx, cy),
            bbox=(gx, gy, tw, th),
            roi=(x0, y0, x1 - x0, y1 - y0),
            elapsed_ms=elapsed_ms,
        )

    def matches_screen(
        self,
        frame: np.ndarray,
        screen_id: str,
        frame_gray: Optional[np.ndarray] = None,
    ) -> bool:
        """極速單一目標畫面驗證（v6.18 Benchmark K2c 勝出：局部 1/2 步長亮度閘門＋局部 0.33x 粗篩，
        6 畫面 40Hz 輪詢由 9.93ms 降至 6.53ms，提速 1.52x、120 實圖 0/720 誤判！）。
        """
        scr = self._screens_by_id.get(screen_id)
        if scr is None or not scr.anchors or frame is None or frame.size == 0:
            return False
        fh, fw = frame.shape[:2]
        matched_cnt = 0
        total = len(scr.anchors)
        for idx, anc_id in enumerate(scr.anchors):
            ent = self.templates.get(anc_id)
            ok = False
            if ent is not None and ent.image_bgr is not None:
                rx, ry, rw, rh = ent.roi
                x0 = max(0, min(fw - 1, rx))
                y0 = max(0, min(fh - 1, ry))
                x1 = max(x0 + 1, min(fw, rx + rw))
                y1 = max(y0 + 1, min(fh, ry + rh))
                sub = frame[y0:y1, x0:x1]
                skipped = False
                if ent.mean_gray >= 0.0 and ent.roi_area_ratio <= 3.5 and sub.size > 0:
                    # v6.63 Benchmark BD2a：連續化 1/2 步長＋單趟 cv2.sumElems＋代數右半減法（5,036.93->4,328.31ms 快 1.16x、0/240 差異）
                    s_half = np.ascontiguousarray(frame[y0:y1:2, x0:x1:2])
                    sh_h, sw_h = s_half.shape[:2]
                    n_px = float(max(1, sh_h * sw_h))
                    tot = cv2.sumElems(s_half)
                    tot_l = 0.114 * tot[0] + 0.587 * tot[1] + 0.299 * tot[2]
                    lcut = 70.0 if ent.roi_area_ratio <= 2.5 else 80.0
                    if abs((tot_l / n_px) - ent.mean_gray) > lcut:
                        skipped = True
                    elif ent.roi_area_ratio <= 2.2 and ent.mean_gray_left >= 0.0 and sw_h >= 4:
                        mid = sw_h // 2
                        sl = cv2.sumElems(s_half[:, :mid])
                        l_sum = 0.114 * sl[0] + 0.587 * sl[1] + 0.299 * sl[2]
                        nl = float(max(1, sh_h * mid))
                        nr = float(max(1, sh_h * (sw_h - mid)))
                        lm = l_sum / nl
                        rm = (tot_l - l_sum) / nr
                        if abs(lm - ent.mean_gray_left) > 80.0 or abs(rm - ent.mean_gray_right) > 80.0:
                            skipped = True
                sub_g_local: Optional[np.ndarray] = None
                if not skipped and ent.mask_1c_half is None and ent.image_gray_third is not None:
                    th3, tw3 = ent.image_gray_third.shape[:2]
                    sw3, sh3 = (x1 - x0) // 3, (y1 - y0) // 3
                    if sw3 >= tw3 and sh3 >= th3:
                        sub_g_local = frame_gray[y0:y1, x0:x1] if (frame_gray is not None and frame_gray.shape[:2] == (fh, fw)) else cv2.cvtColor(sub, cv2.COLOR_BGR2GRAY)
                        sub_3 = cv2.resize(sub_g_local, (sw3, sh3), interpolation=cv2.INTER_AREA)
                        _mn3m, _mx3m, _, _ = cv2.minMaxLoc(sub_3)
                        if _mn3m == _mx3m:
                            skipped = True
                        else:
                            v3, _ = _safe_match_template(sub_3, ent.image_gray_third, mask=None)
                            if v3 < (ent.threshold - 0.22):
                                skipped = True
                if not skipped:
                    ok = self.match_one(frame, anc_id, frame_gray=frame_gray, sub_gray_pre=sub_g_local).matched
            if ok:
                matched_cnt += 1
                if matched_cnt >= scr.min_anchors:
                    return True
            else:
                if matched_cnt + (total - idx - 1) < scr.min_anchors:
                    return False
        return matched_cnt >= scr.min_anchors

    def identify_screen(
        self,
        frame: np.ndarray,
        hint_screens: Optional[list[str]] = None,
        frame_gray: Optional[np.ndarray] = None,
        use_hsv_prefilter: bool = True,
        bypass_cache: bool = False,
    ) -> ScreenMatch:
        """先以 <0.25ms 四區色彩簽章安全剪枝，再依疊層優先級 (priority < 20) 與馬可夫熱點辨識畫面，並內建跨複本指紋快取。"""
        t0 = time.perf_counter()
        if frame is None or frame.size == 0:
            return ScreenMatch(screen_id="unknown", confidence=0.0, matched_anchors=[], elapsed_ms=0.0)

        # 跨複本指紋快取（不限 Python id(frame)，copy=True 同畫面亦 0.05ms 命中！）
        digest = frame[::112, ::96, :].tobytes()
        if (not bypass_cache) and digest == self._cache_digest and self._cache_screen_match is not None:
            c = self._cache_screen_match
            return ScreenMatch(
                screen_id=c.screen_id,
                confidence=c.confidence,
                matched_anchors=list(c.matched_anchors),
                elapsed_ms=(time.perf_counter() - t0) * 1000.0,
            )

        # v6 四區色彩簽章安全預篩（< 0.25 ms，嚴守零誤剪枝邊界：僅剪除亮度／藍頂物理上不可能命中之畫面群）
        cat = "other"
        sig_cl = 100.0
        sig_tb = 50.0
        if use_hsv_prefilter and frame.shape[0] >= 200 and frame.shape[1] >= 200:
            cat, sig = classify_screen_category(frame)
            sig_cl = sig["corner_luma"]
            sig_tb = sig["top_blue_dom"]
            # 純黑／全白平坦轉場影格秒判 unknown，免掃全 50 個畫面！
            if sig["center_std"] < 2.0 and (sig_cl < 18.0 or sig_cl > 245.0):
                out_flat = ScreenMatch(
                    screen_id="unknown",
                    confidence=0.0,
                    matched_anchors=[],
                    elapsed_ms=(time.perf_counter() - t0) * 1000.0,
                )
                self._cache_digest = digest
                self._cache_screen_match = out_flat
                return out_flat

        def _is_screen_plausible(sid: str) -> bool:
            if not use_hsv_prefilter:
                return True
            if sid in self._DARK_MODAL_ONLY_SCREENS and sig_cl >= 122.0:
                return False
            if sid in self._BRIGHT_CITY_ONLY_SCREENS and sig_cl < 80.0:
                return False
            if sid in self._BLUE_HEADER_SUBPAGES and (sig_tb < 25.0 or sig_cl >= 134.0):
                return False
            return True

        if frame_gray is not None and frame_gray.shape[:2] == frame.shape[:2]:
            gray = frame_gray
        else:
            fh_g, fw_g = frame.shape[:2]
            if self._gray_buf is None or self._gray_buf.shape != (fh_g, fw_g):
                self._gray_buf = np.empty((fh_g, fw_g), dtype=np.uint8)
            cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY, dst=self._gray_buf)
            gray = self._gray_buf
        g3_w, g3_h = gray.shape[1] // 3, gray.shape[0] // 3
        # v6.41 AH2a + v6.66 BG1a：預配置 dst=/sum= 緩衝區與扁平 1D memoryview（快 3.86x、0/552 差異）
        if self._g3_buf is None or self._g3_buf.shape != (g3_h, g3_w):
            self._g3_buf = np.empty((g3_h, g3_w), dtype=np.uint8)
            self._g3_ii_buf = np.empty((g3_h + 1, g3_w + 1), dtype=np.int32)
            self._g3_ii_mv = memoryview(self._g3_ii_buf)
            self._g3_ii_flat_mv = memoryview(self._g3_ii_buf.ravel())
        if self._ii_gate_shape != (g3_w, g3_h):
            self._rebuild_ii_gates(g3_w, g3_h)
        gray_third = self._g3_buf
        cv2.resize(gray, (g3_w, g3_h), dst=gray_third, interpolation=cv2.INTER_AREA)
        assert self._g3_ii_buf is not None and self._g3_ii_flat_mv is not None
        cv2.integral(gray_third, sum=self._g3_ii_buf)
        ii_flat = self._g3_ii_flat_mv
        # v6.14 實測最佳化：111/111 非遮罩模板皆走 0.33x，僅 5 組遮罩模板需要 0.50x；改採惰性建立＋cv2.pyrDown（快 1.06x、次像素安全邊距 +0.006->+0.143）
        gray_half: Optional[np.ndarray] = None

        # 嚴格保留 priority < 20 的疊層與彈窗最優先攔截；全螢幕主頁 (priority == 20) 依 hint + 最近畫面 + 色彩大類熱點優先
        hot_peers: list[ScreenSpec] = []
        seen_ids: set[str] = {s.screen_id for s in self._overlay_screens}
        cat_hints: list[str] = []
        if cat == "city_or_world":
            cat_hints = ["main_city", "world_map"]
        elif cat == "blue_subpage":
            cat_hints = ["alliance_menu", "heroes_screen", "mail_screen", "explore_screen"]
        for hs in [*(hint_screens or []), self._last_known_screen, *cat_hints, "main_city"]:
            if hs and hs not in seen_ids:
                spec = self._peer_screens_by_id.get(hs)
                if spec is not None:
                    hot_peers.append(spec)
                    seen_ids.add(hs)

        ordered = (
            self._overlay_screens
            + hot_peers
            + [s for s in self._non_overlay_screens if s.screen_id not in seen_ids]
        )

        best_unknown_score = 0.0
        gates_map = self._screen_anchor_gates
        for scr in ordered:
            if not scr.anchors or not _is_screen_plausible(scr.screen_id):
                continue
            matched_ids: list[str] = []
            scores: list[float] = []
            anc_entries = gates_map.get(scr.screen_id)
            n_anc = len(scr.anchors)

            for idx, (anc_id, anc_ent, gate) in enumerate(anc_entries if anc_entries is not None else ((a, self.templates.get(a), None) for a in scr.anchors)):
                if gate is not None:
                    o00, o01, o10, o11, inv_a, mg, luma_cut, lr = gate
                    sub_mean_g = (ii_flat[o11] - ii_flat[o01] - ii_flat[o10] + ii_flat[o00]) * inv_a
                    if abs(sub_mean_g - mg) > luma_cut:
                        remaining = n_anc - (idx + 1)
                        if len(matched_ids) + remaining < scr.min_anchors:
                            break
                        continue
                    if lr is not None:
                        o0m, o1m, inv_l, inv_r, mgl, mgr = lr
                        lm = (ii_flat[o1m] - ii_flat[o0m] - ii_flat[o10] + ii_flat[o00]) * inv_l
                        rm = (ii_flat[o11] - ii_flat[o01] - ii_flat[o1m] + ii_flat[o0m]) * inv_r
                        if abs(lm - mgl) > 80.0 or abs(rm - mgr) > 80.0:
                            remaining = n_anc - (idx + 1)
                            if len(matched_ids) + remaining < scr.min_anchors:
                                break
                            continue
                if gray_half is None and anc_ent is not None and anc_ent.image_gray_third is None:
                    gray_half = cv2.pyrDown(gray)
                m = self.match_one(
                    frame,
                    anc_id,
                    frame_gray=gray,
                    frame_gray_half=gray_half,
                    frame_gray_third=gray_third,
                )
                if m.score > best_unknown_score:
                    best_unknown_score = m.score
                if m.matched:
                    matched_ids.append(anc_id)
                    scores.append(m.score)
                    if len(matched_ids) >= scr.min_anchors:
                        break
                else:
                    # 提前剪枝：若剩餘 anchor 數量已不可能達到 min_anchors，直接跳過此畫面後續比對
                    remaining = len(scr.anchors) - (idx + 1)
                    if len(matched_ids) + remaining < scr.min_anchors:
                        break

            if len(matched_ids) >= scr.min_anchors:
                avg_conf = float(sum(scores) / len(scores)) if scores else 0.0
                self._last_known_screen = scr.screen_id
                out = ScreenMatch(
                    screen_id=scr.screen_id,
                    confidence=avg_conf,
                    matched_anchors=matched_ids,
                    elapsed_ms=(time.perf_counter() - t0) * 1000.0,
                )
                self._cache_digest = digest
                self._cache_screen_match = out
                return out

        out_unk = ScreenMatch(
            screen_id="unknown",
            confidence=best_unknown_score,
            matched_anchors=[],
            elapsed_ms=(time.perf_counter() - t0) * 1000.0,
        )
        self._cache_digest = digest
        self._cache_screen_match = out_unk
        return out_unk

    def match_screen_buttons(self, frame: np.ndarray, screen_id: str) -> dict[str, MatchResult]:
        """在確認畫面命中後，只比對屬於該畫面的按鈕模板。"""
        results: dict[str, MatchResult] = {}
        for tpl_id, entry in self.templates.items():
            if entry.screen == screen_id:
                results[tpl_id] = self.match_one(frame, tpl_id)
        return results
