"""
樂鑫官方 espressif/esp-box（examples/chatgpt_demo）零改碼相容閘道！

實查 espressif/esp-box/examples/chatgpt_demo/main/main.c 證實它會連續呼叫三支端點：
1. POST /v1/audio/transcriptions  -> 轉交 Google Gemini 3.5 Transcribe（支援臺灣繁體中文）
2. POST /v1/chat/completions      -> 即時抓一張 iPhone 畫面送給 Gemini 雙模型（看圖回答或操控 iPhone）
3. POST /v1/audio/speech          -> 轉交 Google Gemini 3.8 Flash TTS 並用 ffmpeg 轉成 BOX-3 指定 MP3！

【二次審查防呆升級】：
- 防 ESP32 HTTP 逾時：長任務最多先等 6 秒，若 6 秒內做完直接回報結果；超過 6 秒自動轉背景繼續操作並先語音回覆 BOX-3，絕不讓 BOX-3 逾時報錯！
- 支援 BOX-3 語音核准安全閘門：遇到付款／刪檔暫停時，直接對 BOX-3 講「確認放行」或「取消」即可控制！
- 自動去除 Markdown 符號並限制朗讀長度，確保回傳給 BOX-3 的 MP3 檔案輕巧好播、不爆記憶體。
"""

from __future__ import annotations

import asyncio
import base64
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import uuid
from typing import Any, Callable, Dict, List, Optional

from google import genai

from app.config import AppConfig
from app.iphone_bridge import IPhoneBridge
from app.vision_agent import AgentRunResult, DualModelVisionAgent

# 判斷使用者這句話是要「動手操作 iPhone」還是「純聊天／看畫面回答」的快速意圖結構
INTENT_ROUTER_FORMAT: Dict[str, Any] = {
    "type": "text",
    "mime_type": "application/json",
    "schema": {
        "type": "object",
        "properties": {
            "needs_iphone_control": {
                "type": "boolean",
                "description": "若使用者要求點擊、滑動、打開 App、輸入文字、發訊息、設定手機等實際操作，設為 true；若只是問答或看目前畫面回答問題，設為 false。",
            },
            "goal": {
                "type": "string",
                "description": "若 needs_iphone_control 為 true，整理出清楚的操作目標。",
            },
            "prefer_smart_model": {
                "type": "boolean",
                "description": "若是複雜多步驟任務或需要精細判斷，設為 true。",
            },
            "direct_reply": {
                "type": "string",
                "description": "若 needs_iphone_control 為 false，直接用簡短口語的臺灣繁體中文（不含 Markdown 符號）看畫面回答使用者。",
            },
        },
        "required": ["needs_iphone_control", "direct_reply"],
    },
}


def clean_text_for_box3_speech(text: str, max_chars: int = 75) -> str:
    """移除 Markdown／不支援符號並收斂字數（防原廠 1.5s UAF 與 KaiTiCN20 符號豆腐塊）。"""
    cleaned = re.sub(r"[`*_#>~\[\]]+", "", text or "")
    cleaned = (
        cleaned.replace("「", "【")
        .replace("」", "】")
        .replace("『", "【")
        .replace("』", "】")
        .replace("“", '"')
        .replace("”", '"')
        .replace("→", "到")
    )
    cleaned = re.sub(r"[\U00010000-\U0010ffff]", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    if len(cleaned) > max_chars:
        cleaned = cleaned[: max_chars - 1].rstrip("，、。 ") + "。"
    return cleaned or "好的，已收到。"


def convert_wav_to_mp3(wav_bytes: bytes) -> bytes:
    """用本機 ffmpeg 把 Gemini TTS WAV 轉成樂鑫 BOX-3 專用純 MPEG 單聲道 MP3（24kHz/48k/無 ID3/無 Xing）。"""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("找不到 ffmpeg，無法把 Gemini TTS 音檔轉成 BOX-3 需要的 MP3 格式。")
    proc = subprocess.run(
        [
            ffmpeg_bin,
            "-y",
            "-loglevel",
            "error",
            "-f",
            "wav",
            "-i",
            "pipe:0",
            "-map_metadata",
            "-1",
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "48k",
            "-ar",
            "24000",
            "-ac",
            "1",
            "-id3v2_version",
            "0",
            "-write_xing",
            "0",
            "-f",
            "mp3",
            "pipe:1",
        ],
        input=wav_bytes,
        capture_output=True,
        timeout=30,
        check=False,
    )
    if proc.returncode != 0 or not proc.stdout:
        err = proc.stderr.decode("utf-8", errors="replace").strip()
        raise RuntimeError(f"ffmpeg 轉 MP3 失敗：{err}")
    return proc.stdout


class Box3GeminiGateway:
    """承接樂鑫 ESP32-S3-BOX-3 的三段式 OpenAI 請求，全部改用 Google Gemini API Key 執行。"""

    def __init__(
        self,
        config: AppConfig,
        bridge: IPhoneBridge,
        agent: DualModelVisionAgent,
        client_factory: Optional[Callable[[str], Any]] = None,
        inline_wait_sec: float = 6.0,
    ) -> None:
        self.config = config
        self.bridge = bridge
        self.agent = agent
        self._client_factory = client_factory or (lambda k: genai.Client(api_key=k, http_options={"timeout": 30.0}))
        self._client_cache: Dict[str, Any] = {}
        self._tts_cache: Dict[str, bytes] = {}
        self.inline_wait_sec = inline_wait_sec
        self._bg_task: Optional[asyncio.Task[AgentRunResult]] = None
        self._last_task_summary: str = ""

    def _get_client(self, api_key: str) -> Any:
        client = self._client_cache.get(api_key)
        if client is None:
            client = self._client_factory(api_key)
            self._client_cache[api_key] = client
        return client

    def _transcribe_sync(self, api_key: str, audio_bytes: bytes, filename: str = "audio.wav") -> str:
        """把 BOX-3 錄下的 16kHz WAV 轉文字：直接使用 Inline AudioContent，避開 Files API 65 條驗證錯。"""
        client = self._get_client(api_key)
        suffix = os.path.splitext(filename)[1] or ".wav"
        mime_type = "audio/wav" if suffix.lower() == ".wav" else "audio/mpeg"
        b64 = base64.b64encode(audio_bytes).decode("utf-8")

        if self.config.gemini_stt_model == "gemini-3.5-transcribe":
            try:
                res = client.interactions.create(
                    model="gemini-3.5-transcribe",
                    input=[{"type": "audio", "data": b64, "mime_type": mime_type}],
                )
                text = (getattr(res, "output_text", None) or "").strip()
                if text:
                    return text
            except Exception:
                pass

        res = client.interactions.create(
            model=self.config.gemini_fast_model,
            input=[
                {"type": "text", "text": "請將這段語音精準轉寫為臺灣繁體中文（英文專有名詞保留原文），只輸出使用者講的話，不要加任何說明。"},
                {"type": "audio", "data": b64, "mime_type": mime_type},
            ],
        )
        return (getattr(res, "output_text", None) or "").strip()

    async def handle_audio_transcription(
        self,
        audio_bytes: bytes,
        filename: str,
        api_key: str,
    ) -> Dict[str, str]:
        text = await asyncio.to_thread(self._transcribe_sync, api_key, audio_bytes, filename)
        return {"text": text}

    def _route_and_answer_sync(self, api_key: str, user_text: str, frame_b64: Optional[str]) -> Dict[str, Any]:
        client = self._client_factory(api_key)
        bg_note = f"\n背景手機任務最新狀態：{self._last_task_summary}" if self._last_task_summary else ""
        inputs: List[Dict[str, Any]] = [
            {
                "type": "text",
                "text": (
                    f"使用者透過 ESP32-S3-BOX-3 語音說：{user_text}{bg_note}\n"
                    "附圖是目前 iPhone 的即時畫面（若有的話）。\n"
                    "請判斷：這是只要看畫面／聊天直接回答就好，還是需要動手操作 iPhone？"
                ),
            }
        ]
        if frame_b64:
            inputs.append({"type": "image", "data": frame_b64, "mime_type": "image/jpeg"})

        interaction = client.interactions.create(
            model=self.config.gemini_fast_model,
            system_instruction="你是搭配 ESP32-S3-BOX-3 螢幕與 iPhone 的語音助理。回答請用口語、簡短（60 字以內最好聽）、純臺灣正體繁體中文，不要輸出 Markdown 符號。",
            input=inputs,
            response_format=INTENT_ROUTER_FORMAT,
            generation_config={"thinking_level": "low"},
        )
        raw = (getattr(interaction, "output_text", None) or "").strip()
        return json.loads(raw)

    def _try_handle_voice_safety_command(self, user_text: str) -> Optional[str]:
        """若目前有安全確認正在等主人決定，採「拒絕優先＋查詢排除＋明確放行口令」避免口語誤放行。"""
        pending = self.agent.list_pending_confirmations()
        if not pending:
            return None
        cid = pending[0]["confirmation_id"]
        low = re.sub(r"\s+", " ", (user_text or "").strip().lower())

        # 1. 查詢疑問句不放行也不取消
        if any(q in low for q in ("嗎", "什麼", "多少", "為什麼", "怎麼", "?")):
            if not any(n in low for n in ("取消", "不要", "拒絕", "停止", "別")):
                return None

        # 2. 拒絕／取消詞絕對優先
        if any(n in low for n in ("取消", "不要", "別", "拒絕", "停止", "暫停", "先不要", "算了", "不放行", "不同意", "不確認", "cancel", "stop", "reject", "no")):
            self.agent.resolve_confirmation(cid, approved=False)
            return "沒問題，已經幫你攔截並取消這一步操作。"

        # 3. 僅接受明確放行口令（移除單字「好」「ok」以免誤觸）
        if any(a in low for a in ("確認放行", "確認執行", "同意放行", "確定放行", "幫我放行", "放行", "approve", "yes, confirm")):
            self.agent.resolve_confirmation(cid, approved=True)
            return "好的，已放行這個高風險步驟，繼續幫你完成。"
        return None

    async def handle_chat_completion(
        self,
        messages: List[Dict[str, Any]],
        api_key: str,
    ) -> Dict[str, Any]:
        """承接 BOX-3 的 /v1/chat/completions：自動帶入實時 iPhone 畫面，決定回答或操作手機（防逾時設計）。"""
        user_text = ""
        for msg in reversed(messages):
            if msg.get("role") == "user":
                content = msg.get("content", "")
                if isinstance(content, str):
                    user_text = content.strip()
                elif isinstance(content, list):
                    user_text = " ".join(str(p.get("text", "")) for p in content if isinstance(p, dict)).strip()
                break

        if not user_text:
            user_text = "你好，請問手機現在顯示什麼？"

        # 優先檢查是否為口頭回覆待確認的安全閘門
        safety_reply = self._try_handle_voice_safety_command(user_text)
        if safety_reply is not None:
            return self._wrap_openai_chat(safety_reply, "safety-gate")

        # 優先檢查緊急停止口令
        if self.agent.is_running and any(k in user_text for k in ("停止操作", "停下來", "不要按了")):
            self.agent.request_stop()
            return self._wrap_openai_chat("好的，已經立刻停止操作你的 iPhone。", "agent-stop")

        frame_b64: Optional[str] = None
        try:
            frame = await self.bridge.capture_screenshot(max_width=640, force_fresh=False)
            frame_b64 = base64.b64encode(frame.jpeg_bytes).decode("utf-8")
        except Exception:
            frame_b64 = None

        routed = await asyncio.to_thread(self._route_and_answer_sync, api_key, user_text, frame_b64)
        if routed.get("needs_iphone_control"):
            goal = str(routed.get("goal") or user_text)
            prefer_smart = bool(routed.get("prefer_smart_model", False))

            async def _runner() -> AgentRunResult:
                self._last_task_summary = f"執行中：{goal}"
                res = await self.agent.run_task(goal=goal, api_key=api_key, prefer_smart=prefer_smart)
                self._last_task_summary = f"任務「{goal}」結果：{res.final_reply}"
                return res

            task = asyncio.create_task(_runner())
            self._bg_task = task

            # 智慧混合等待：最多先等 inline_wait_sec 秒；快速任務直接回報成果，長任務不讓 BOX-3 HTTP 逾時！
            done, _pending = await asyncio.wait({task}, timeout=self.inline_wait_sec)
            if task in done:
                run_res = task.result()
                reply_text = clean_text_for_box3_speech(run_res.final_reply)
                model_used = ",".join(run_res.models_used) or self.config.gemini_fast_model
            else:
                reply_text = clean_text_for_box3_speech(
                    f"好的，我已經在背景幫你操作 iPhone：{goal}，等一下可以問我做好了沒。"
                )
                model_used = f"{self.config.gemini_fast_model}+bg"
        else:
            reply_text = clean_text_for_box3_speech(
                str(routed.get("direct_reply") or "我聽到了，請問要幫你做什麼？")
            )
            model_used = self.config.gemini_fast_model

        return self._wrap_openai_chat(reply_text, model_used)

    @staticmethod
    def _wrap_openai_chat(reply_text: str, model_used: str) -> Dict[str, Any]:
        comp_tokens = max(1, len(reply_text))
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
                "prompt_tokens": 1,
                "completion_tokens": comp_tokens,
                "total_tokens": 1 + comp_tokens,
            },
        }

    def _synthesize_wav_sync(self, api_key: str, text: str) -> bytes:
        """使用 Google 最新 gemini-3.8-flash-tts（Interactions API 新版 response_format）合成自然語音 WAV。"""
        client = self._get_client(api_key)
        clean_input = clean_text_for_box3_speech(text)
        interaction = client.interactions.create(
            model=self.config.gemini_tts_model,
            input=clean_input,
            response_format={"type": "audio"},
            generation_config={"speech_config": [{"voice": self.config.gemini_tts_voice}]},
        )
        out_audio = getattr(interaction, "output_audio", None)
        if not out_audio or not getattr(out_audio, "data", None):
            raise RuntimeError(f"模型 {self.config.gemini_tts_model} 未回傳音訊資料")
        raw = out_audio.data
        return base64.b64decode(raw) if isinstance(raw, str) else bytes(raw)

    async def handle_audio_speech(self, text: str, api_key: str) -> bytes:
        cache_key = f"{self.config.gemini_tts_voice}:{clean_text_for_box3_speech(text)}"
        if cache_key in self._tts_cache:
            return self._tts_cache[cache_key]
        wav_bytes = await asyncio.to_thread(self._synthesize_wav_sync, api_key, text)
        mp3_bytes = await asyncio.to_thread(convert_wav_to_mp3, wav_bytes)
        if len(self._tts_cache) >= 64:
            self._tts_cache.pop(next(iter(self._tts_cache)))
        self._tts_cache[cache_key] = mp3_bytes
        return mp3_bytes
