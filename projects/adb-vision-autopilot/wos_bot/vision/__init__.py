"""三級視覺辨識引擎匯出介面（Tier 1: OpenCV ROI 模板 -> Tier 2: PaddleOCR ROI -> Tier 3: VLM 備援）。"""

from .matcher import MatchResult, OcrRoiSpec, RoiTemplateMatcher, ScreenMatch, ScreenSpec, TemplateEntry
from .ocr_engine import OcrResult, RoiOcrEngine
from .vlm_client import VlmDecision, VlmFallbackClient, parse_vlm_json

__all__ = [
    "MatchResult",
    "OcrResult",
    "OcrRoiSpec",
    "RoiOcrEngine",
    "RoiTemplateMatcher",
    "ScreenMatch",
    "ScreenSpec",
    "TemplateEntry",
    "VlmDecision",
    "VlmFallbackClient",
    "parse_vlm_json",
]
