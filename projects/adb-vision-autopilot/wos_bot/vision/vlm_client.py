"""第 3 級視覺辨識備援：可切換供應商之視覺語言模型（VLM）API 客戶端。

設計規格（對應【一、2c】、【三、3】、【四、6】）：
1. 只有當第 1 級（OpenCV 模板）與第 2 級（PaddleOCR）都無法辨識目前畫面時才呼叫。
2. 當 config.yaml 的 general.offline_mode = true 時一律不呼叫 VLM，直接回傳 None 由狀態機記錄截圖並按返回。
3. 供應商（openai_compatible / gemini / anthropic）、端點與 API 金鑰全數由 config.local.yaml 讀取，絕不寫死單一廠商。
4. 強制要求回傳 JSON：{"screen": ..., "action": ..., "x": ..., "y": ..., "anchor_roi": [x, y, w, h], "reason": ...}。
"""

from __future__ import annotations

import base64
import json
import logging
import re
import time
from dataclasses import dataclass
from typing import Any, Optional, Tuple

import cv2
import httpx
import numpy as np


@dataclass
class VlmDecision:
    screen: str
    action: str  # 'tap' | 'back' | 'none'
    x: int
    y: int
    anchor_roi: Optional[Tuple[int, int, int, int]]
    reason: str
    raw_text: str
    elapsed_ms: float


SYSTEM_PROMPT_ZH = """你是《無盡冬日 Whiteout Survival》手機遊戲（固定解析度寬 720 x 高 1280）的畫面狀態辨識助手。
請根據輸入的 720x1280 遊戲截圖判斷目前所在畫面與最安全的下一步動作。
嚴格遵守安全鐵律：
- 絕對禁止點擊任何購買、儲值、花費鑽石、禮包直購、解散或退出聯盟、刪除角色的按鈕！若遇到禮包彈窗或未知付費視窗，請選擇關閉按鈕（X）或 action="back"。
- 只回傳單一純 JSON 物件，不要加任何額外文字：
{
  "screen": "畫面英文代號，例如 popup_promo / alliance_menu / mail_list / world_map",
  "action": "tap 或 back 或 none",
  "x": 整數X座標(0~719),
  "y": 整數Y座標(0~1279),
  "anchor_roi": [特徵小圖左上角x, y, 寬w, 高h],
  "reason": "繁體中文簡短說明"
}"""


def parse_vlm_json(raw_text: str, width: int = 720, height: int = 1280) -> Optional[dict[str, Any]]:
    """從模型回覆字串中安全擷取 JSON 物件（相容 Markdown 程式區塊包覆）。"""
    if not raw_text:
        return None
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", cleaned, flags=re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1)
    else:
        brace_match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if brace_match:
            cleaned = brace_match.group(0)

    try:
        obj = json.loads(cleaned)
    except json.JSONDecodeError:
        return None

    if not isinstance(obj, dict) or "screen" not in obj or "action" not in obj:
        return None

    x = max(0, min(width - 1, int(obj.get("x") or 0)))
    y = max(0, min(height - 1, int(obj.get("y") or 0)))
    action = str(obj.get("action") or "back").strip().lower()
    if action not in ("tap", "back", "none"):
        action = "back"

    anchor_roi = None
    raw_roi = obj.get("anchor_roi")
    if isinstance(raw_roi, (list, tuple)) and len(raw_roi) == 4:
        try:
            rx, ry, rw, rh = [int(v) for v in raw_roi]
            if rw >= 16 and rh >= 16:
                anchor_roi = (
                    max(0, min(width - 16, rx)),
                    max(0, min(height - 16, ry)),
                    min(rw, width),
                    min(rh, height),
                )
        except (TypeError, ValueError):
            anchor_roi = None

    return {
        "screen": str(obj.get("screen") or "unknown").strip(),
        "action": action,
        "x": x,
        "y": y,
        "anchor_roi": anchor_roi,
        "reason": str(obj.get("reason") or "").strip(),
    }


class VlmFallbackClient:
    """支援 OpenAI 相容端點、Google Gemini 與 Anthropic Claude 的可切換 VLM 備援介面。"""

    def __init__(
        self,
        config: dict[str, Any],
        logger: Optional[logging.Logger] = None,
    ) -> None:
        general_cfg = config.get("general") or {}
        vlm_cfg = config.get("vlm") or {}

        self.offline_mode: bool = bool(general_cfg.get("offline_mode", False))
        self.enabled: bool = bool(vlm_cfg.get("enabled", False))
        self.provider: str = str(vlm_cfg.get("provider") or "openai_compatible").strip().lower()
        self.base_url: str = str(vlm_cfg.get("base_url") or "https://api.openai.com/v1").rstrip("/")
        self.model: str = str(vlm_cfg.get("model") or "gpt-4o-mini").strip()
        self.api_key: str = str(vlm_cfg.get("api_key") or "").strip()
        self.timeout_sec: float = float(vlm_cfg.get("timeout_sec", 15.0))
        self.log = logger or logging.getLogger("wos_bot.vision.vlm")

    def is_available(self) -> bool:
        """檢查目前是否允許且已設定好 VLM 呼叫。"""
        if self.offline_mode:
            return False
        if not self.enabled:
            return False
        if not self.api_key or "PUT_YOUR_" in self.api_key:
            return False
        return True

    @staticmethod
    def encode_frame_jpeg_b64(frame_bgr: np.ndarray, quality: int = 85) -> str:
        ok, buf = cv2.imencode(".jpg", frame_bgr, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
        if not ok:
            raise RuntimeError("無法將遊戲影格編碼為 JPEG")
        return base64.b64encode(buf.tobytes()).decode("ascii")

    def analyze_unknown_screen(
        self,
        frame_bgr: np.ndarray,
        task_hint: str = "",
    ) -> Optional[VlmDecision]:
        """將無法辨識的 720x1280 畫面送交 VLM 判斷；離線模式或未啟用時安全回傳 None。"""
        if self.offline_mode:
            self.log.info("目前已開啟離線模式（offline_mode=true），跳過 VLM 呼叫")
            return None
        if not self.is_available():
            self.log.info("VLM 尚未啟用或未設定有效金鑰（vlm.enabled=%s），跳過 VLM 呼叫", self.enabled)
            return None

        t0 = time.perf_counter()
        b64_jpg = self.encode_frame_jpeg_b64(frame_bgr)
        user_prompt = "請辨識這張 720x1280 畫面並回傳 JSON。"
        if task_hint:
            user_prompt += f" 目前正在執行的任務目標：{task_hint}"

        try:
            if self.provider == "openai_compatible":
                raw_text = self._call_openai_compatible(b64_jpg, user_prompt)
            elif self.provider == "gemini":
                raw_text = self._call_gemini(b64_jpg, user_prompt)
            elif self.provider == "anthropic":
                raw_text = self._call_anthropic(b64_jpg, user_prompt)
            else:
                raise ValueError(f"不支援的 VLM provider 設定：{self.provider}")
        except Exception as exc:
            self.log.error("呼叫 VLM (%s / %s) 失敗：%s", self.provider, self.model, exc)
            return None

        fh, fw = frame_bgr.shape[:2]
        parsed = parse_vlm_json(raw_text, width=fw, height=fh)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        if parsed is None:
            self.log.warning("VLM 回傳內容無法解析為有效 JSON：%s", raw_text[:200])
            return None

        return VlmDecision(
            screen=parsed["screen"],
            action=parsed["action"],
            x=parsed["x"],
            y=parsed["y"],
            anchor_roi=parsed["anchor_roi"],
            reason=parsed["reason"],
            raw_text=raw_text,
            elapsed_ms=elapsed_ms,
        )

    def _call_openai_compatible(self, b64_jpg: str, user_prompt: str) -> str:
        url = f"{self.base_url}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self.model,
            "temperature": 0.1,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT_ZH},
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": user_prompt},
                        {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64_jpg}"}},
                    ],
                },
            ],
        }
        with httpx.Client(timeout=self.timeout_sec) as client:
            resp = client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()
        return str(data["choices"][0]["message"]["content"])

    def _call_gemini(self, b64_jpg: str, user_prompt: str) -> str:
        base = self.base_url if "generativelanguage" in self.base_url else "https://generativelanguage.googleapis.com/v1beta"
        url = f"{base}/models/{self.model}:generateContent"
        payload = {
            "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT_ZH}]},
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {"text": user_prompt},
                        {"inlineData": {"mimeType": "image/jpeg", "data": b64_jpg}},
                    ],
                }
            ],
            "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"},
        }
        with httpx.Client(timeout=self.timeout_sec) as client:
            resp = client.post(url, params={"key": self.api_key}, json=payload)
            resp.raise_for_status()
            data = resp.json()
        return str(data["candidates"][0]["content"]["parts"][0]["text"])

    def _call_anthropic(self, b64_jpg: str, user_prompt: str) -> str:
        base = self.base_url if "anthropic" in self.base_url else "https://api.anthropic.com"
        url = f"{base}/v1/messages"
        headers = {
            "x-api-key": self.api_key,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self.model,
            "max_tokens": 512,
            "system": SYSTEM_PROMPT_ZH,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "image",
                            "source": {"type": "base64", "media_type": "image/jpeg", "data": b64_jpg},
                        },
                        {"type": "text", "text": user_prompt},
                    ],
                }
            ],
        }
        with httpx.Client(timeout=self.timeout_sec) as client:
            resp = client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()
        return str(data["content"][0]["text"])
