"""全架構反覆分析與自動化驗證測試套件（涵蓋 BOX-3、Seeed XIAO、Gemini 三核與安全閘門）。"""

from __future__ import annotations

import asyncio
import base64
import io
import json
import math
import shutil
import struct
import wave
from types import SimpleNamespace
from typing import Any, Dict, List

import pytest
from fastapi.testclient import TestClient
from google.genai import types as genai_types

from app.box3_openai_compat import Box3GeminiGateway, convert_wav_to_mp3
from app.config import AppConfig, validate_box3_base_url
from app.gemini_verifier import match_best_models, verify_gemini_api_key
from app.iphone_bridge import IPhoneBridge
from app.live_session import build_live_connect_config
from app.main import HubState, create_app
from app.vision_agent import DualModelVisionAgent, is_dangerous_action, norm_to_pixel


def _make_test_wav(duration_sec: float = 0.25, sample_rate: int = 16000) -> bytes:
    """產生與樂鑫 ESP32-S3-BOX-3 相同規格（16kHz 16-bit 單聲道）的合法 WAV 音檔。"""
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for i in range(int(sample_rate * duration_sec)):
            val = int(12000 * math.sin(2.0 * math.pi * 440.0 * i / sample_rate))
            frames.extend(struct.pack("<h", val))
        wf.writeframes(bytes(frames))
    return buf.getvalue()


class FakeGeminiClient:
    """模擬 google-genai 3.x Client，用於精準驗證參數規格、雙模型路由與 BOX-3 全流程。"""

    def __init__(self, visible_models: List[str], responses: List[Any] | None = None) -> None:
        self.visible_models = visible_models
        self.responses = list(responses or [])
        self.recorded_calls: List[Dict[str, Any]] = []
        self.models = SimpleNamespace(list=self._list_models)
        self.interactions = SimpleNamespace(create=self._create_interaction)
        self.files = SimpleNamespace(upload=self._upload_file, delete=self._delete_file)

    def _list_models(self):
        return [SimpleNamespace(name=f"models/{m}") for m in self.visible_models]

    def _upload_file(self, file: str):
        return SimpleNamespace(name="files/tmp_wav_123", uri="https://example.invalid/files/123", mime_type="audio/wav")

    def _delete_file(self, name: str):
        return None

    def _create_interaction(self, **kwargs):
        # 硬性防呆檢查：確認絕不傳送 Gemini 3.6/3.8/4 已棄用的採樣參數！
        gen_cfg = kwargs.get("generation_config") or {}
        for forbidden in ("temperature", "top_p", "top_k"):
            assert forbidden not in kwargs, f"不可傳送已棄用參數 {forbidden}"
            assert forbidden not in gen_cfg, f"generation_config 不可包含已棄用參數 {forbidden}"
        self.recorded_calls.append(kwargs)
        if self.responses:
            nxt = self.responses.pop(0)
            if isinstance(nxt, Exception):
                raise nxt
            return nxt
        return SimpleNamespace(output_text="正常")


# ---------------------------------------------------------------------------
# 驗證 1：樂鑫 espressif/esp-box 硬體設定限制（URL_SIZE=64 與雙斜線相容）
# ---------------------------------------------------------------------------
def test_box3_base_url_length_limit():
    ok_check = validate_box3_base_url("http://192.168.1.100:8765/v1/")
    assert ok_check["ok"] is True
    assert ok_check["byte_length"] <= 63

    too_long = validate_box3_base_url("https://very-long-commercial-domain-name-example.cloudflareworkers.dev/api/v1/")
    assert too_long["ok"] is False
    assert any("URL_SIZE" in e for e in too_long["errors"])


# ---------------------------------------------------------------------------
# 驗證 2：Gemini API Key 雙模型＋即時語音自動匹配（付費版 vs 免費版自動降級）
# ---------------------------------------------------------------------------
def test_gemini_key_verifier_paid_and_free_matching():
    paid_models = [
        "gemini-3.8-live",
        "gemini-4-argon",
        "gemini-3.8-flash",
        "gemini-3.5-transcribe",
        "gemini-3.8-flash-tts",
    ]
    fake_paid = FakeGeminiClient(paid_models)
    report_paid = verify_gemini_api_key(
        "AIzaFakePaidKey123456",
        config=AppConfig(),
        run_live_probes=True,
        client_factory=lambda _k: fake_paid,
    )
    assert report_paid.key_valid is True
    assert report_paid.recommended_models["live"]["matched"] == "gemini-3.8-live"
    assert report_paid.recommended_models["smart"]["matched"] == "gemini-4-argon"
    assert report_paid.recommended_models["fast"]["matched"] == "gemini-3.8-flash"
    assert len(report_paid.probes) == 2
    assert all(p.ok for p in report_paid.probes)

    # 若金鑰未開通付費版（看不到 gemini-4-argon），必須自動降級並發出清楚提醒
    free_models = ["gemini-3.8-live", "gemini-3.8-flash", "gemini-3.8-flash-tts"]
    fake_free = FakeGeminiClient(free_models)
    report_free = verify_gemini_api_key(
        "AIzaFakeFreeKey123456",
        config=AppConfig(),
        run_live_probes=True,
        client_factory=lambda _k: fake_free,
    )
    assert report_free.key_valid is True
    assert report_free.recommended_models["smart"]["matched"] == "gemini-3.8-flash"
    assert report_free.recommended_models["smart"]["is_fallback"] is True
    assert any("gemini-4-argon" in w for w in report_free.warnings)


# ---------------------------------------------------------------------------
# 驗證 3：Gemini Live API（gemini-3.8-live）官方 SDK 3.6.1 實例化驗證
# ---------------------------------------------------------------------------
def test_live_connect_config_matches_real_sdk():
    cfg = build_live_connect_config(resume_handle="handle-abc")
    assert isinstance(cfg, genai_types.LiveConnectConfig)
    assert cfg.response_modalities == [genai_types.Modality.AUDIO]
    # 必開壓縮，避免音訊＋實時 iPhone 畫面超過 2 分鐘斷線
    assert cfg.context_window_compression is not None
    assert cfg.context_window_compression.sliding_window is not None
    # 必開續傳與雙向即時字幕（BOX-3 小螢幕顯示需要）
    assert cfg.session_resumption is not None
    assert cfg.session_resumption.handle == "handle-abc"
    assert cfg.input_audio_transcription is not None
    assert cfg.output_audio_transcription is not None
    # 全部工具必須為 NON_BLOCKING，才能邊聊天邊背景控 iPhone
    decls = cfg.tools[0].function_declarations
    assert len(decls) == 3
    assert all(d.behavior == genai_types.Behavior.NON_BLOCKING for d in decls)


# ---------------------------------------------------------------------------
# 驗證 4：雙模型視覺操控（Fast 點擊 → 要求升級 Smart 接手 → 座標換算 → 安全確認攔截）
# ---------------------------------------------------------------------------
def test_dual_model_escalation_and_safety_gate():
    assert norm_to_pixel(500, 500, 480, 1040) == (240, 520)
    assert norm_to_pixel(1200, -50, 480, 1040) == (479, 1)
    assert is_dangerous_action({"reason": "點擊確認付款 NT$ 1,280", "requires_confirmation": False}) is True
    assert is_dangerous_action({"reason": "點擊天氣圖示", "requires_confirmation": False}) is False

    cfg = AppConfig(gemini_api_key="AIzaDummyKey", iphone_bridge_mode="mock")
    bridge = IPhoneBridge(cfg)

    # 情境 A：第 1 步 Fast 模型回報畫面太複雜要求升級 → 立刻自動換 Smart（gemini-4-argon）接手點擊 → 第 2 步完成
    fake_client = FakeGeminiClient(
        visible_models=[],
        responses=[
            SimpleNamespace(
                output_text=json.dumps(
                    {
                        "screen_summary": "主畫面有多個圖示",
                        "action": "wait",
                        "reason": "介面複雜請求旗艦模型確認",
                        "escalate_to_smart": True,
                    }
                )
            ),
            SimpleNamespace(
                output_text=json.dumps(
                    {
                        "screen_summary": "看到設定圖示",
                        "action": "tap",
                        "x": 550,
                        "y": 300,
                        "reason": "點擊設定圖示",
                        "requires_confirmation": False,
                    }
                )
            ),
            SimpleNamespace(
                output_text=json.dumps(
                    {
                        "screen_summary": "已進入設定頁",
                        "action": "done",
                        "reason": "任務完成",
                        "final_reply": "已經幫你打開設定頁面囉！",
                    }
                )
            ),
        ],
    )
    agent = DualModelVisionAgent(cfg, bridge, client_factory=lambda _k: fake_client)
    res = asyncio.run(agent.run_task("打開設定", max_steps=4))
    assert res.ok is True
    assert "gemini-3.8-flash" in res.models_used
    assert "gemini-4-argon" in res.models_used
    assert "已經幫你打開設定" in res.final_reply

    # 情境 B：遇到「付款」高風險操作，安全閘門必須暫停並在主人拒絕時成功攔截！
    danger_client = FakeGeminiClient(
        visible_models=[],
        responses=[
            SimpleNamespace(
                output_text=json.dumps(
                    {
                        "screen_summary": "看到 Apple Pay 付款按鈕",
                        "action": "tap",
                        "x": 500,
                        "y": 800,
                        "reason": "準備點擊確認付款 1280 元",
                        "requires_confirmation": True,
                    }
                )
            )
        ],
    )
    danger_agent = DualModelVisionAgent(cfg, bridge, client_factory=lambda _k: danger_client)

    async def _run_and_reject():
        async def _on_evt(ev: Dict[str, Any]):
            if ev.get("type") == "safety_confirmation_required":
                danger_agent.resolve_confirmation(ev["confirmation_id"], approved=False)

        return await danger_agent.run_task("幫我結帳", on_event=_on_evt, max_steps=2)

    danger_res = asyncio.run(_run_and_reject())
    assert danger_res.ok is False
    assert danger_res.stopped_reason == "safety_rejected"
    assert danger_res.steps[0].safety_paused is True
    assert danger_res.steps[0].executed is False


# ---------------------------------------------------------------------------
# 驗證 5：樂鑫 espressif/esp-box 原廠韌體三段端點全鏈路實測（含真實 ffmpeg 轉 MP3！）
# ---------------------------------------------------------------------------
def test_box3_full_openai_compat_pipeline_with_client_gemini_key():
    # 模擬伺服器未設金鑰，直接從 BOX-3 的 Authorization: Bearer AIza... 接收 GEMINI_API_KEY！
    cfg = AppConfig(gemini_api_key="", allow_client_gemini_key=True, iphone_bridge_mode="mock")
    bridge = IPhoneBridge(cfg)
    wav_sample = _make_test_wav()
    b64_wav = base64.b64encode(wav_sample).decode("utf-8")

    fake_client = FakeGeminiClient(
        visible_models=[],
        responses=[
            # 1. /v1/audio/transcriptions -> gemini-3.5-transcribe
            SimpleNamespace(output_text="幫我看一下我手機這筆刷卡多少錢"),
            # 2. /v1/chat/completions -> 看實時 iPhone 畫面直接回答
            SimpleNamespace(
                output_text=json.dumps(
                    {
                        "needs_iphone_control": False,
                        "direct_reply": "你手機上這筆刷卡是台北咖啡廳一千兩百八十元。",
                    }
                )
            ),
            # 3. /v1/audio/speech -> gemini-3.8-flash-tts 回傳 WAV
            SimpleNamespace(output_audio=SimpleNamespace(data=b64_wav, mime_type="audio/wav")),
        ],
    )
    agent = DualModelVisionAgent(cfg, bridge, client_factory=lambda _k: fake_client)
    gateway = Box3GeminiGateway(cfg, bridge, agent, client_factory=lambda _k: fake_client)

    state = HubState(config=cfg)
    state.bridge = bridge
    state.agent = agent
    state.box3_gateway = gateway
    app = create_app(config=cfg, state=state)
    client = TestClient(app)
    headers = {"Authorization": "Bearer AIzaBox3DirectGeminiKeyTest"}

    # Step 1：故意測試雙斜線 /v1//audio/transcriptions（模擬 esp-box 預設結尾斜線拼接）
    r1 = client.post(
        "/v1//audio/transcriptions",
        headers=headers,
        files={"file": ("record.wav", wav_sample, "audio/wav")},
        data={"model": "whisper-1", "language": "en", "response_format": "json"},
    )
    assert r1.status_code == 200
    assert "刷卡多少錢" in r1.json()["text"]

    # Step 2：/v1/chat/completions（自動帶入 iPhone 截圖看畫面回答！）
    r2 = client.post(
        "/v1/chat/completions",
        headers=headers,
        json={"model": "gpt-3.5-turbo", "messages": [{"role": "user", "content": r1.json()["text"]}]},
    )
    assert r2.status_code == 200
    reply = r2.json()["choices"][0]["message"]["content"]
    assert "一千兩百八十元" in reply
    # 確認呼叫 Gemini 時確實帶入了 iPhone 實時畫面圖片！
    chat_call = fake_client.recorded_calls[1]
    assert any(isinstance(part, dict) and part.get("type") == "image" for part in chat_call["input"])

    # Step 3：/v1/audio/speech（若本機有 ffmpeg，驗證真的產出合法 MP3 位元組！）
    if shutil.which("ffmpeg"):
        r3 = client.post(
            "/v1/audio/speech",
            headers=headers,
            json={"model": "tts-1", "input": reply, "voice": "nova", "response_format": "mp3"},
        )
        assert r3.status_code == 200
        assert r3.headers["content-type"].startswith("audio/mpeg")
        assert len(r3.content) > 200
        # 驗證真實 MP3 標頭（ID3 或 MPEG Frame Sync 0xFF 0xE0..0xFF）
        assert r3.content[:3] == b"ID3" or (r3.content[0] == 0xFF and (r3.content[1] & 0xE0) == 0xE0)


# ---------------------------------------------------------------------------
# 驗證 6：Seeed XIAO CLI 指令精準度與網頁控制面板 API 健檢
# ---------------------------------------------------------------------------
def test_xiao_cli_command_builder_and_web_endpoints():
    cfg = AppConfig(iphone_bridge_mode="mock", esp32agent_device="a1b2")
    bridge = IPhoneBridge(cfg)
    assert bridge.build_cli_command("io", "tap", "240,520", "--aim")[-5:] == [
        "--device",
        "a1b2",
        "io",
        "tap",
        "240,520",
    ] or bridge.build_cli_command("io", "tap", "240,520", "--aim")[1:] == [
        "--device",
        "a1b2",
        "io",
        "tap",
        "240,520",
        "--aim",
    ]

    app = create_app(config=cfg)
    client = TestClient(app)
    r_home = client.get("/")
    assert r_home.status_code == 200
    assert "小龍蝦" in r_home.text

    r_status = client.get("/api/status")
    assert r_status.status_code == 200
    assert r_status.json()["box3_gateway"]["ok"] is True

    r_frame = client.get("/api/iphone/frame.jpg")
    assert r_frame.status_code == 200
    assert r_frame.content[:2] == b"\xff\xd8"


# ---------------------------------------------------------------------------
# 驗證 7（二次審查補測）：ESP32 鍵盤非 ASCII 防呆 ＋ BOX-3 防逾時背景續跑與語音核准
# ---------------------------------------------------------------------------
def test_second_pass_audit_guards():
    cfg = AppConfig(gemini_api_key="AIzaDummyKey", iphone_bridge_mode="mock")
    bridge = IPhoneBridge(cfg)

    # 1. 臺灣大千注音直譯器：中文輸入自動轉成注音鍵位 ASCII 序列
    zh_type = asyncio.run(bridge.type_text("你好台北"))
    assert zh_type.ok is True
    assert zh_type.command[-1] == "su3cl3w961o3"

    ok_type = asyncio.run(bridge.type_text("nihao"))
    assert ok_type.ok is True

    # 2. BOX-3 長任務超過 inline_wait_sec 時，必須立刻回傳進度不逾時，且背景任務照常完成！
    async def _test_bg_no_timeout():
        async def slow_run_task(goal: str, api_key: str | None = None, prefer_smart: bool = False, **_kw):
            await asyncio.sleep(0.35)
            from app.vision_agent import AgentRunResult
            return AgentRunResult(ok=True, goal=goal, final_reply="背景任務已順利完成！", models_used=["gemini-3.8-flash"])

        fake_client = FakeGeminiClient(
            visible_models=[],
            responses=[
                SimpleNamespace(
                    output_text=json.dumps(
                        {
                            "needs_iphone_control": True,
                            "goal": "打開記帳並新增 1280 元",
                            "prefer_smart_model": False,
                            "direct_reply": "",
                        }
                    )
                )
            ],
        )
        agent = DualModelVisionAgent(cfg, bridge, client_factory=lambda _k: fake_client)
        agent.run_task = slow_run_task  # type: ignore[method-assign]
        gw = Box3GeminiGateway(cfg, bridge, agent, client_factory=lambda _k: fake_client, inline_wait_sec=0.05)

        resp = await gw.handle_chat_completion(
            messages=[{"role": "user", "content": "幫我打開記帳新增 1280 元"}],
            api_key="AIzaDummyKey",
        )
        content = resp["choices"][0]["message"]["content"]
        assert "背景幫你操作 iPhone" in content
        assert gw._bg_task is not None
        final_res = await gw._bg_task
        assert final_res.ok is True
        assert "背景任務已順利完成" in gw._last_task_summary

    asyncio.run(_test_bg_no_timeout())

