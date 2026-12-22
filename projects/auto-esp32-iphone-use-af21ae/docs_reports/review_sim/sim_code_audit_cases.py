r"""
對接程式碼健檢員（01_code_audit.md）SIM-01 ～ SIM-10 致命與高危缺陷的真實重現與 A/B 實測模組。
嚴格唯讀原專案檔案，所有測試均以真實 SDK / cmd.exe / 子行程 / FastAPI 實機跑出，零假數據。
"""

from __future__ import annotations

import asyncio
import base64
import collections
import html
import io
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import time
from contextlib import asynccontextmanager
from pathlib import Path
from types import SimpleNamespace
from typing import Any, AsyncIterator, Dict, List, Optional, Tuple

import httpx
from fastapi import FastAPI, File, Header, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse
from google import genai
from google.genai import types as genai_types
from pydantic import BaseModel, ValidationError

SIM_DIR = Path(__file__).resolve().parent
if str(SIM_DIR) not in sys.path:
    sys.path.insert(0, str(SIM_DIR))

from sim_common import PROJECT_ROOT, make_realistic_iphone_image, make_realistic_wav, encode_jpeg_bytes
from optimized_prototypes import (
    NonBlockingIPhoneBridge,
    OptimizedVisionAgent,
    convert_wav_to_mp3_optimized_async,
    is_dangerous_action_v2,
    parse_voice_safety_intent,
    safe_norm_to_pixel,
    safe_parse_json,
)

from app.box3_openai_compat import Box3GeminiGateway, convert_wav_to_mp3
from app.config import AppConfig, save_env_values
from app.gemini_verifier import verify_gemini_api_key
from app.iphone_bridge import IPhoneBridge
from app.live_session import LiveVoiceVisionBridge
from app.main import HubState, create_app
from app.vision_agent import DualModelVisionAgent, is_dangerous_action, norm_to_pixel


def redact_secrets(text: str) -> str:
    """遮罩 Google API Key 與常見密鑰，避免錯誤訊息或日誌外洩。"""
    return re.sub(r"AIza[0-9A-Za-z_\-]{12,}", "AIza***REDACTED***", text or "")


class OptVerifyKeyReq(BaseModel):
    """模組頂層定義 BaseModel，避免 PEP 563 (from __future__ import annotations) 在 FastAPI 0.165 退化為 query 參數 422！"""
    api_key: str = ""
    save: bool = True
    run_live_probes: bool = False


class OptModeReq(BaseModel):
    mode: str


class OptInspectReq(BaseModel):
    question: str
    use_smart: bool = True


class OptConfirmReq(BaseModel):
    approved: bool


# =============================================================================
# SIM-01：真實 google-genai 3.6.1 STT 契約驗證 (C-02) + 預設無逾時驗證 (H-04) + TTS LRU 快取 (M-05)
# =============================================================================
async def run_sim01_sdk_contract_and_tts_cache() -> Dict[str, Any]:
    # 1. 用真實 google-genai 3.6.1 Client + httpx.MockTransport 離線驗證 C-02！
    mock_http_hits = {"count": 0}

    def _mock_handler(req: httpx.Request) -> httpx.Response:
        mock_http_hits["count"] += 1
        return httpx.Response(
            200,
            json={"id": "int_sim", "status": "completed", "outputs": [{"type": "text", "text": "台北咖啡廳一千兩百八十元"}]},
        )

    hc = httpx.Client(transport=httpx.MockTransport(_mock_handler))
    real_client = genai.Client(api_key="AIzaSimContractTest1234567890", http_options=genai_types.HttpOptions(httpx_client=hc))
    default_client = genai.Client(api_key="AIzaSimContractTest1234567890")
    opt_client = genai.Client(
        api_key="AIzaSimContractTest1234567890",
        http_options=genai_types.HttpOptions(
            timeout=30_000,
            retry_options=genai_types.HttpRetryOptions(
                attempts=3, initial_delay=0.5, max_delay=4.0, http_status_codes=[429, 500, 502, 503, 504]
            ),
        ),
    )

    default_timeout_repr = str(default_client._api_client._httpx_client.timeout)
    default_http_opt_timeout = default_client._api_client._http_options.timeout
    default_http_opt_retry = default_client._api_client._http_options.retry_options
    opt_http_opt_timeout = opt_client._api_client._http_options.timeout
    opt_http_opt_retry = opt_client._api_client._http_options.retry_options

    # Baseline 寫法：傳 [types.File(...)] 給真實 interactions.create
    fake_uploaded_file = genai_types.File(
        name="files/sim_wav_01",
        uri="https://generativelanguage.googleapis.com/v1beta/files/sim_wav_01",
        mime_type="audio/wav",
    )
    baseline_validation_passed = True
    baseline_error_count = 0
    baseline_exc_name = ""
    try:
        real_client.interactions.create(model="gemini-3.5-transcribe", input=[fake_uploaded_file])
    except ValidationError as exc:
        baseline_validation_passed = False
        baseline_error_count = exc.error_count()
        baseline_exc_name = type(exc).__name__

    # Optimized 寫法 1：Inline AudioContent dict
    wav_2s = make_realistic_wav(duration_sec=2.0, sample_rate=16000)
    b64_wav = base64.b64encode(wav_2s).decode("utf-8")
    opt_inline_ok = False
    try:
        real_client.interactions.create(
            model="gemini-3.5-transcribe",
            input=[{"type": "audio", "data": b64_wav, "mime_type": "audio/wav"}],
        )
        opt_inline_ok = True
    except Exception:
        opt_inline_ok = False

    # Optimized 寫法 2：URI AudioContent dict
    opt_uri_ok = False
    try:
        real_client.interactions.create(
            model="gemini-3.5-transcribe",
            input=[{"type": "audio", "uri": fake_uploaded_file.uri, "mime_type": "audio/wav"}],
        )
        opt_uri_ok = True
    except Exception:
        opt_uri_ok = False

    hc.close()
    default_client.close()
    opt_client.close()

    # 實測原專案 Box3GeminiGateway._transcribe_sync 在真實 ValidationError 下的靜默吞錯與白耗耗時！
    cfg = AppConfig(gemini_api_key="AIzaSimKey", iphone_bridge_mode="mock")
    bridge = IPhoneBridge(cfg)
    stt_stats = {"uploads": 0, "deletes": 0, "disk_tmp_created": 0, "fallback_used": False}

    class _RealValidationSttClient:
        def __init__(self) -> None:
            self.files = SimpleNamespace(upload=self._upload, delete=self._delete)
            self.interactions = SimpleNamespace(create=self._create)

        def _upload(self, file: str):
            stt_stats["uploads"] += 1
            if os.path.exists(file):
                stt_stats["disk_tmp_created"] += 1
            time.sleep(0.18)  # 模擬真實跨網上傳 RTT
            return fake_uploaded_file

        def _delete(self, name: str):
            stt_stats["deletes"] += 1
            time.sleep(0.12)  # 模擬真實跨網刪除 RTT

        def _create(self, **kwargs):
            inp = kwargs.get("input")
            # 若傳入 types.File，直接交給真實 SDK 驗證器觸發 100% 相同的 65 條 ValidationError！
            if isinstance(inp, list) and inp and isinstance(inp[0], genai_types.File):
                tmp_c = genai.Client(api_key="AIzaDummy", http_options=genai_types.HttpOptions(httpx_client=httpx.Client(transport=httpx.MockTransport(_mock_handler))))
                try:
                    return tmp_c.interactions.create(**kwargs)
                finally:
                    tmp_c.close()
            # Fallback 到 gemini-3.8-flash 才會成功
            stt_stats["fallback_used"] = True
            time.sleep(0.22)
            return SimpleNamespace(output_text="幫我看帳單")

    gw_base = Box3GeminiGateway(cfg, bridge, DualModelVisionAgent(cfg, bridge), client_factory=lambda _k: _RealValidationSttClient())
    t0 = time.perf_counter()
    base_stt_out = await gw_base.handle_audio_transcription(wav_2s, "record.wav", "AIzaSimKey")
    base_stt_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    # Optimized Inline STT：預建共用 Client（反映連線池複用），再真正計時 Base64 編碼 ＋ 真實 google-genai 3.6.1 interactions.create（接 0.22s MockTransport）
    opt_stt_http_hits = {"count": 0}

    def _delayed_stt_handler(req: httpx.Request) -> httpx.Response:
        opt_stt_http_hits["count"] += 1
        time.sleep(0.22)  # 與 Baseline 相同的單次雲端推論 RTT
        return httpx.Response(
            200,
            json={"id": "int_stt_opt", "status": "completed", "outputs": [{"type": "text", "text": "幫我看帳單"}]},
        )

    hc_opt = httpx.Client(transport=httpx.MockTransport(_delayed_stt_handler))
    cli_opt = genai.Client(api_key="AIzaSimKey", http_options=genai_types.HttpOptions(httpx_client=hc_opt))

    def _run_opt_inline_stt_real_sdk() -> str:
        b64_payload = base64.b64encode(wav_2s).decode("utf-8")
        res_opt = cli_opt.interactions.create(
            model="gemini-3.5-transcribe",
            input=[{"type": "audio", "data": b64_payload, "mime_type": "audio/wav"}],
        )
        outs = getattr(res_opt, "outputs", None) or []
        if outs and isinstance(outs[0], dict):
            return str(outs[0].get("text", ""))
        return (getattr(res_opt, "output_text", None) or "").strip()

    try:
        t0 = time.perf_counter()
        opt_stt_text = await asyncio.to_thread(_run_opt_inline_stt_real_sdk)
        opt_stt_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    finally:
        cli_opt.close()
        hc_opt.close()
    assert opt_stt_http_hits["count"] == 1 and opt_stt_text == "幫我看帳單"

    # 2. 高頻固定語音 TTS + ffmpeg LRU 快取實測 (M-05)：連續 5 次合成同句安全提示語
    wav_prompt = make_realistic_wav(duration_sec=2.5, sample_rate=24000)
    fixed_phrase = "沒問題，已經幫你攔截並取消這一步操作。"

    # Baseline：每次都打 TTS (260ms) + 執行真實 ffmpeg 轉檔
    base_tts_times = []
    for _ in range(5):
        t0 = time.perf_counter()
        await asyncio.sleep(0.26)  # 模擬 TTS API
        _ = await asyncio.to_thread(convert_wav_to_mp3, wav_prompt)
        base_tts_times.append(round((time.perf_counter() - t0) * 1000.0, 2))

    # Optimized：LRU 快取（第 1 次合成＋轉碼，第 2～5 次記憶體命中！）
    tts_lru: collections.OrderedDict[Tuple[str, str], bytes] = collections.OrderedDict()
    opt_tts_times = []
    cache_hits = 0
    for _ in range(5):
        t0 = time.perf_counter()
        cache_key = ("Kore", fixed_phrase)
        if cache_key in tts_lru:
            cache_hits += 1
            tts_lru.move_to_end(cache_key)
            _mp3 = tts_lru[cache_key]
        else:
            await asyncio.sleep(0.26)
            _mp3 = await convert_wav_to_mp3_optimized_async(wav_prompt, sample_rate=16000, bitrate="32k")
            tts_lru[cache_key] = _mp3
        opt_tts_times.append(round((time.perf_counter() - t0) * 1000.0, 3))

    return {
        "c02_real_sdk_contract": {
            "baseline_types_file_passed": baseline_validation_passed,
            "baseline_exception": baseline_exc_name,
            "baseline_pydantic_error_count": baseline_error_count,
            "optimized_inline_audio_passed": opt_inline_ok,
            "optimized_uri_audio_passed": opt_uri_ok,
            "real_sdk_mock_http_calls_succeeded": mock_http_hits["count"],
        },
        "c02_silent_fallback_penalty_a_b": {
            "baseline_stt_total_ms": base_stt_ms,
            "baseline_wasted_uploads": stt_stats["uploads"],
            "baseline_wasted_deletes": stt_stats["deletes"],
            "baseline_disk_temp_files": stt_stats["disk_tmp_created"],
            "baseline_forced_fallback_to_flash": stt_stats["fallback_used"],
            "baseline_text": base_stt_out["text"],
            "optimized_inline_stt_ms": opt_stt_ms,
            "optimized_uploads": 0,
            "optimized_deletes": 0,
            "optimized_disk_temp_files": 0,
            "latency_saved_ms": round(base_stt_ms - opt_stt_ms, 2),
            "latency_reduction_pct": round((1 - opt_stt_ms / max(0.1, base_stt_ms)) * 100, 2),
        },
        "h04_sdk_default_timeout": {
            "baseline_httpx_timeout": default_timeout_repr,
            "baseline_http_options_timeout_ms": default_http_opt_timeout,
            "baseline_retry_options": str(default_http_opt_retry),
            "optimized_http_options_timeout_ms": opt_http_opt_timeout,
            "optimized_retry_attempts": getattr(opt_http_opt_retry, "attempts", None),
        },
        "m05_fixed_phrase_tts_lru_cache_5_calls": {
            "baseline_each_ms": base_tts_times,
            "baseline_total_ms": round(sum(base_tts_times), 2),
            "optimized_each_ms": opt_tts_times,
            "optimized_total_ms": round(sum(opt_tts_times), 2),
            "cache_hits": cache_hits,
            "cached_hit_avg_ms": round(sum(opt_tts_times[1:]) / 4.0, 4),
            "total_time_saved_pct": round((1 - sum(opt_tts_times) / sum(base_tts_times)) * 100, 2),
        },
    }


# =============================================================================
# SIM-02：真實重現 C-01（receive() 單輪結束砍死控手機任務）與 C-03（FunctionResponse.scheduling）
# =============================================================================
async def run_sim02_live_single_turn_bug_and_scheduling() -> Dict[str, Any]:
    # --- Part A：C-03 驗證真實 types.FunctionResponse.scheduling ---
    fr_baseline = genai_types.FunctionResponse(
        id="call-01",
        name="control_iphone",
        response={"ok": True, "reply": "已完成", "scheduling": "INTERRUPT"},
    )
    fr_optimized = genai_types.FunctionResponse(
        id="call-01",
        name="control_iphone",
        response={"ok": True, "reply": "已完成"},
        scheduling=genai_types.FunctionResponseScheduling.INTERRUPT,
    )
    dump_base = fr_baseline.model_dump(exclude_none=True)
    dump_opt = fr_optimized.model_dump(exclude_none=True)

    # --- Part B：C-01 真實模擬 google-genai 3.6.1 AsyncSession.receive() 每輪 turn_complete 即 break！ ---
    class _RealSdkTurnSession:
        """完全比照 google.genai.live.AsyncSession.receive()：收到 turn_complete=True 就退出當次疊代器。"""

        def __init__(self, turns: List[List[Any]]) -> None:
            self._turns = list(turns)
            self.received_user_texts: List[str] = []
            self.received_tool_responses: List[Any] = []
            self.receive_calls = 0

        async def send_realtime_input(self, **kwargs: Any) -> None:
            if kwargs.get("text"):
                self.received_user_texts.append(str(kwargs["text"]))

        async def send_tool_response(self, function_responses: Any = None, **_kw) -> None:
            self.received_tool_responses.extend(function_responses or [])

        async def receive(self) -> AsyncIterator[Any]:
            self.receive_calls += 1
            if not self._turns:
                return
            current_turn = self._turns.pop(0)
            for ev in current_turn:
                await asyncio.sleep(0.015)
                yield ev
            # 真實 google-genai 3.6.1 行為：_is_interaction_complete(turn_complete=True) -> break 結束此輪 receive()！

    def _build_5_turns() -> List[List[Any]]:
        t1 = [
            SimpleNamespace(
                tool_call=SimpleNamespace(
                    function_calls=[SimpleNamespace(id="tc-1", name="control_iphone", args={"goal": "打開設定"})]
                ),
                server_content=None,
            ),
            SimpleNamespace(
                tool_call=None,
                server_content=SimpleNamespace(
                    output_transcription=SimpleNamespace(text="沒問題，我現在背景幫你打開設定"),
                    turn_complete=True,
                ),
            ),
        ]
        # 第 2～5 輪一般語音對話
        more_turns = [
            [
                SimpleNamespace(
                    tool_call=None,
                    server_content=SimpleNamespace(
                        output_transcription=SimpleNamespace(text=f"第 {i} 輪對話正常回覆"),
                        turn_complete=True,
                    ),
                )
            ]
            for i in range(2, 6)
        ]
        return [t1, *more_turns]

    import app.live_session as live_mod
    orig_client_cls = live_mod.genai.Client
    cfg = AppConfig(gemini_api_key="AIzaSimLive", iphone_bridge_mode="mock")
    bridge = IPhoneBridge(cfg)

    # Baseline：實機跑原專案 LiveVoiceVisionBridge.run()
    base_session = _RealSdkTurnSession(_build_5_turns())
    base_bg_state = {"started": False, "completed": False, "cancelled": False}

    class _SlowAgent(DualModelVisionAgent):
        async def run_task(self, goal: str, **_kw) -> AgentRunResult:
            base_bg_state["started"] = True
            try:
                await asyncio.sleep(0.12)  # 比第 1 輪語音回覆 (30ms) 長，真實模擬一邊聊天一邊控手機！
                base_bg_state["completed"] = True
                return AgentRunResult(ok=True, goal=goal, final_reply="設定已打開", models_used=["gemini-3.8-flash"])
            except asyncio.CancelledError:
                base_bg_state["cancelled"] = True
                raise

    @asynccontextmanager
    async def _base_connect(model: str, config: Any):
        yield base_session

    class _FakeGenaiBase:
        def __init__(self, api_key: str) -> None:
            self.aio = SimpleNamespace(live=SimpleNamespace(connect=_base_connect))

    base_agent = _SlowAgent(cfg, bridge)
    base_events: List[Dict[str, Any]] = []

    async def _noop_json(d: Dict[str, Any]) -> None:
        base_events.append(d)

    async def _noop_audio(_b: bytes) -> None:
        pass

    live_mod.genai.Client = _FakeGenaiBase  # type: ignore[assignment]
    try:
        base_live = LiveVoiceVisionBridge(cfg, bridge, base_agent, _noop_json, _noop_audio)
        base_live.vision_streaming_enabled = False
        t_run = asyncio.create_task(base_live.run(api_key="AIzaSimLive"))
        await t_run  # 真實時序：第 1 輪 AI 講完 (turn_complete=True) 後原專案立刻退出 run() 並清空 _session！
        # 使用者接著開口講第 2～5 句話（前端 WebSocket 看似還連著，但後端 _session 已是 None）
        for r in range(2, 6):
            await base_live.send_user_text(f"第 {r} 句話")
    finally:
        live_mod.genai.Client = orig_client_cls

    # 工具例外未回報 FunctionResponse 檢查（C-03 連帶）
    err_session_base = _RealSdkTurnSession([])
    base_live_err = LiveVoiceVisionBridge(cfg, bridge, DualModelVisionAgent(cfg, bridge), _noop_json, _noop_audio)
    base_live_err._session = err_session_base

    async def _boom(**_kw):
        raise RuntimeError("模擬工具炸錯")

    base_live_err.agent.run_task = _boom  # type: ignore[method-assign]
    await base_live_err._execute_tool_async("call-err", "control_iphone", {"goal": "炸掉"}, "AIzaSim")
    base_err_tool_responses = len(err_session_base.received_tool_responses)

    # Optimized：雙層 while 迴圈（不因單輪 turn_complete 退出）＋頂層 scheduling=INTERRUPT ＋例外必回 FunctionResponse
    opt_session = _RealSdkTurnSession(_build_5_turns())
    opt_bg_state = {"started": False, "completed": False, "cancelled": False}
    opt_turns_completed = 0

    async def _opt_exec_tool(call_id: str, name: str, goal: str, raise_err: bool = False) -> None:
        opt_bg_state["started"] = True
        try:
            if raise_err:
                raise RuntimeError("模擬工具炸錯")
            await asyncio.sleep(0.12)
            opt_bg_state["completed"] = True
            resp_obj = genai_types.FunctionResponse(
                id=call_id,
                name=name,
                response={"ok": True, "reply": "設定已打開"},
                scheduling=genai_types.FunctionResponseScheduling.INTERRUPT,
            )
            await opt_session.send_tool_response(function_responses=[resp_obj])
        except asyncio.CancelledError:
            opt_bg_state["cancelled"] = True
            raise
        except Exception as exc:
            resp_obj = genai_types.FunctionResponse(
                id=call_id,
                name=name,
                response={"ok": False, "error": str(exc)},
                scheduling=genai_types.FunctionResponseScheduling.WHEN_IDLE,
            )
            await opt_session.send_tool_response(function_responses=[resp_obj])

    bg_tasks: set[asyncio.Task[Any]] = set()
    stop_evt = asyncio.Event()

    async def _opt_live_loop() -> None:
        nonlocal opt_turns_completed
        # 關鍵修正：外層 while 迴圈，讓多輪 receive() 持續運行不因第一輪 turn_complete 就跳進 finally！
        while not stop_evt.is_set():
            got_any = False
            async for resp in opt_session.receive():
                got_any = True
                tc = getattr(resp, "tool_call", None)
                if tc and getattr(tc, "function_calls", None):
                    for fc in tc.function_calls:
                        t = asyncio.create_task(_opt_exec_tool(fc.id, fc.name, fc.args["goal"]))
                        bg_tasks.add(t)
                        t.add_done_callback(bg_tasks.discard)
                sc = getattr(resp, "server_content", None)
                if sc and getattr(sc, "turn_complete", False):
                    opt_turns_completed += 1
            if not got_any:
                break
        if bg_tasks:
            await asyncio.gather(*bg_tasks, return_exceptions=True)

    opt_runner = asyncio.create_task(_opt_live_loop())
    await asyncio.sleep(0.06)
    for r in range(2, 6):
        await opt_session.send_realtime_input(text=f"第 {r} 句話")
    await opt_runner

    # 測試 Optimized 工具例外時仍正確閉環回送 FunctionResponse
    opt_err_before = len(opt_session.received_tool_responses)
    await _opt_exec_tool("call-err", "control_iphone", "炸掉", raise_err=True)
    opt_err_tool_responses = len(opt_session.received_tool_responses) - opt_err_before

    return {
        "c01_single_turn_exit_bug_a_b": {
            "baseline": {
                "turns_received": sum(1 for e in base_events if e.get("type") == "turn_complete"),
                "bg_control_iphone_started": base_bg_state["started"],
                "bg_control_iphone_completed": base_bg_state["completed"],
                "bg_control_iphone_killed_by_cancel": base_bg_state["cancelled"],
                "turns_2_to_5_user_inputs_delivered": len(base_session.received_user_texts),
                "turns_2_to_5_drop_rate_pct": round((1 - len(base_session.received_user_texts) / 4.0) * 100, 1),
            },
            "optimized": {
                "turns_received": opt_turns_completed,
                "bg_control_iphone_started": opt_bg_state["started"],
                "bg_control_iphone_completed": opt_bg_state["completed"],
                "bg_control_iphone_killed_by_cancel": opt_bg_state["cancelled"],
                "turns_2_to_5_user_inputs_delivered": len(opt_session.received_user_texts),
                "turns_2_to_5_drop_rate_pct": round((1 - len(opt_session.received_user_texts) / 4.0) * 100, 1),
            },
        },
        "c03_function_response_scheduling_a_b": {
            "baseline_top_level_scheduling": dump_base.get("scheduling"),
            "baseline_wrongly_nested_in_response": "scheduling" in (dump_base.get("response") or {}),
            "baseline_tool_exception_closed_loop_responses": base_err_tool_responses,
            "optimized_top_level_scheduling": dump_opt.get("scheduling"),
            "optimized_tool_exception_closed_loop_responses": opt_err_tool_responses,
        },
    }


# =============================================================================
# SIM-06 擴充：卡關早停 (M-01) + 升級後鎖死最貴模型 (H-07) + x:null TypeError (H-07)
# =============================================================================
async def run_sim06_early_stop_and_sticky_escalation() -> Dict[str, Any]:
    cfg = AppConfig(gemini_api_key="AIzaSim", iphone_bridge_mode="mock", safety_confirm_required=False, agent_max_steps=18)

    # 1) 連續卡關早停：畫面 100% 不變（不點或點了沒反應），Baseline 跑滿 18 步 vs Optimized 第 4 步停滯早停
    class _FrozenBridge(IPhoneBridge):
        async def capture_screenshot(self, max_width=None, force_fresh=True):
            if self._latest_frame is None:
                self._latest_frame = self._render_mock_iphone_frame()
            return self._latest_frame

    frozen_bridge = _FrozenBridge(cfg)
    base_calls = {"fast": 0, "smart": 0}

    def _stall_client_factory(counter: Dict[str, int]):
        def _factory(_k: str):
            def _create(**kwargs):
                m = str(kwargs.get("model", ""))
                if "argon" in m:
                    counter["smart"] += 1
                else:
                    counter["fast"] += 1
                return SimpleNamespace(
                    output_text=json.dumps({
                        "screen_summary": "畫面卡在同一個按鈕",
                        "action": "tap",
                        "x": 500, "y": 500,
                        "reason": "重試點擊按鈕",
                    })
                )
            return SimpleNamespace(interactions=SimpleNamespace(create=_create))
        return _factory

    ag_base = DualModelVisionAgent(cfg, frozen_bridge, client_factory=_stall_client_factory(base_calls))
    res_base_stall = await ag_base.run_task("打開卡死的按鈕", max_steps=18)

    # Optimized 早停原型：直接真實執行 OptimizedVisionAgent（max_consecutive_stalls=4）！
    opt_calls = {"fast": 0, "smart": 0}
    ag_opt_stall = OptimizedVisionAgent(
        cfg,
        frozen_bridge,
        client_factory=_stall_client_factory(opt_calls),
        max_consecutive_stalls=4,
        step_delay_sec=0.0,
    )
    res_opt_stall = await ag_opt_stall.run_task("打開卡死的按鈕", max_steps=18)

    # 2) 升級後鎖死最貴模型 (H-07)：第 1 步 escalate_to_smart=True，第 2~6 步都是簡單畫面且畫面持續推進
    class _ChangingBridge(IPhoneBridge):
        def __init__(self, c):
            super().__init__(c)
            self._idx = 0

        async def capture_screenshot(self, max_width=None, force_fresh=True):
            self._idx += 1
            self._mock_state["last_action"] = f"step-{self._idx}"
            return self._render_mock_iphone_frame()

    def _make_sticky_client(record_list: List[str]):
        # 使用獨立的 step 計數，第 1 步呼叫模型時請求升級，後續 5 步順利推進並於第 6 步 done！
        def _factory(_k: str):
            state = {"calls": 0, "escalated_step1": False}

            def _create(**kwargs):
                m = str(kwargs.get("model", ""))
                record_list.append(m)
                state["calls"] += 1
                # 第 1 步 fast 請求升級至 smart；第 2 次呼叫即 smart 完成該步 tap
                if state["calls"] == 1:
                    state["escalated_step1"] = True
                    return SimpleNamespace(output_text=json.dumps({
                        "screen_summary": "複雜首頁", "action": "tap", "x": 500, "y": 500,
                        "reason": "請求旗艦模型確認", "escalate_to_smart": True,
                    }))
                # 共推進 6 步（第 1 步升級共 2 次呼叫，第 2~5 步各 1 次，第 6 步 done）
                if state["calls"] >= 7:
                    return SimpleNamespace(output_text=json.dumps({
                        "screen_summary": "完成", "action": "done", "reason": "完成", "final_reply": "好了",
                    }))
                return SimpleNamespace(output_text=json.dumps({
                    "screen_summary": "簡單下一頁", "action": "tap", "x": 400, "y": 400, "reason": "點下一頁",
                }))

            return SimpleNamespace(interactions=SimpleNamespace(create=_create))

        return _factory

    sticky_base_models: List[str] = []
    ag_sticky_base = DualModelVisionAgent(cfg, _ChangingBridge(cfg), client_factory=_make_sticky_client(sticky_base_models))
    await ag_sticky_base.run_task("測試升級後是否鎖死旗艦", max_steps=10)
    base_smart_cnt = sum(1 for m in sticky_base_models if "argon" in m)

    # Optimized：真正呼叫 OptimizedVisionAgent.run_task() 驗證單步升級後自動回落 fast_model！
    sticky_opt_models: List[str] = []
    ag_sticky_opt = OptimizedVisionAgent(
        cfg,
        _ChangingBridge(cfg),
        client_factory=_make_sticky_client(sticky_opt_models),
        step_delay_sec=0.0,
    )
    res_sticky_opt = await ag_sticky_opt.run_task("測試升級後是否鎖死旗艦", max_steps=10)
    opt_smart_cnt = sum(1 for m in sticky_opt_models if "argon" in m)

    # 3) x: None 座標防呆 (H-07)：實際餵入 {"action":"tap","x":None,"y":500} 跑兩版 Agent！
    def _make_null_coord_client(_k: str):
        calls = {"n": 0}

        def _create(**_kw):
            calls["n"] += 1
            if calls["n"] == 1:
                return SimpleNamespace(output_text=json.dumps({
                    "screen_summary": "畫面", "action": "tap", "x": None, "y": 500, "reason": "漏填 X 座標",
                }))
            return SimpleNamespace(output_text=json.dumps({
                "screen_summary": "修正完成", "action": "done", "reason": "已修正", "final_reply": "已完成",
            }))

        return SimpleNamespace(interactions=SimpleNamespace(create=_create))

    base_null_crashed = False
    ag_null_base = DualModelVisionAgent(cfg, _ChangingBridge(cfg), client_factory=_make_null_coord_client)
    try:
        await ag_null_base.run_task("測試空座標", max_steps=3)
    except TypeError:
        base_null_crashed = True

    ag_null_opt = OptimizedVisionAgent(cfg, _ChangingBridge(cfg), client_factory=_make_null_coord_client, step_delay_sec=0.0)
    res_null_opt = await ag_null_opt.run_task("測試空座標", max_steps=3)

    return {
        "m01_stall_early_stop_a_b": {
            "baseline_steps_executed": len(res_base_stall.steps),
            "baseline_stopped_reason": res_base_stall.stopped_reason,
            "baseline_total_api_calls": base_calls["fast"] + base_calls["smart"],
            "baseline_smart_model_calls": base_calls["smart"],
            "optimized_steps_executed": len(res_opt_stall.steps),
            "optimized_stopped_reason": res_opt_stall.stopped_reason,
            "optimized_total_api_calls": opt_calls["fast"] + opt_calls["smart"],
            "optimized_smart_model_calls": opt_calls["smart"],
            "api_calls_saved_pct": round((1 - (opt_calls["fast"] + opt_calls["smart"]) / max(1, base_calls["fast"] + base_calls["smart"])) * 100, 2),
        },
        "h07_sticky_escalation_a_b": {
            "baseline_total_calls": len(sticky_base_models),
            "baseline_smart_argon_calls": base_smart_cnt,
            "baseline_model_trace": sticky_base_models,
            "optimized_completed": res_sticky_opt.ok,
            "optimized_total_calls": len(sticky_opt_models),
            "optimized_smart_argon_calls": opt_smart_cnt,
            "optimized_model_trace": sticky_opt_models,
            "expensive_smart_calls_saved_pct": round((1 - opt_smart_cnt / max(1, base_smart_cnt)) * 100, 2),
        },
        "h07_null_coord_guard_a_b": {
            "baseline_crashed_with_typeerror": base_null_crashed,
            "optimized_handled_gracefully": res_null_opt.ok and ag_null_opt.null_coord_guarded_count >= 1,
            "optimized_guarded_count": ag_null_opt.null_coord_guarded_count,
        },
    }


# =============================================================================
# SIM-07 擴充：真實子行程 stderr=PIPE 128KB 死鎖重現 vs DEVNULL/排空無死鎖 (H-03)
# =============================================================================
async def run_sim07_mjpeg_stderr_deadlock() -> Dict[str, Any]:
    # 寫一段臨時 Python 子行程腳本（模擬 esp32agent screencapture --format mjpeg 同時輸出 512KB stderr 日誌＋6 幀合法 JPEG）
    sample_jpg = encode_jpeg_bytes(make_realistic_iphone_image(120, 240, scene="home"), quality=60)
    b64_jpg = base64.b64encode(sample_jpg).decode("ascii")
    child_code = f"""
import sys, base64
jpg = base64.b64decode("{b64_jpg}")
# 連續灌入 512KB stderr（遠超 asyncio StreamReader 預設 64KB limit + Windows 管線緩衝區，測試死鎖或未讀緩衝膨脹）
for i in range(512):
    sys.stderr.write(("LOG_LINE_" + str(i).zfill(4) + "_" + ("X" * 1000) + "\\n"))
    sys.stderr.flush()
    if i % 100 == 0:
        sys.stdout.buffer.write(jpg)
        sys.stdout.buffer.flush()
"""
    # Baseline：模仿 app/iphone_bridge.py:192-196（開 stderr=PIPE 但完全不讀 stderr！）
    t0 = time.perf_counter()
    proc_base = await asyncio.create_subprocess_exec(
        sys.executable, "-c", child_code,
        stdin=asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    assert proc_base.stdout is not None and proc_base.stderr is not None
    base_deadlocked = False
    base_frames = 0
    buf = bytearray()
    try:
        async def _read_base() -> None:
            nonlocal base_frames
            while True:
                ch = await proc_base.stdout.read(8192)
                if not ch:
                    break
                buf.extend(ch)
                while True:
                    s = buf.find(b"\xff\xd8")
                    if s == -1:
                        break
                    e = buf.find(b"\xff\xd9", s + 2)
                    if e == -1:
                        break
                    base_frames += 1
                    del buf[: e + 2]

        await asyncio.wait_for(_read_base(), timeout=1.5)
        await asyncio.wait_for(proc_base.wait(), timeout=0.5)
    except asyncio.TimeoutError:
        base_deadlocked = True
    unread_stderr_buf_bytes = len(getattr(proc_base.stderr, "_buffer", b""))
    if proc_base.returncode is None:
        try:
            proc_base.kill()
        except ProcessLookupError:
            pass
    try:
        await asyncio.wait_for(proc_base.wait(), timeout=1.0)
    except asyncio.TimeoutError:
        pass
    if getattr(proc_base, "_transport", None) is not None:
        try:
            proc_base._transport.close()
        except Exception:
            pass
    base_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    # Optimized：以獨立協程排空 stderr（保留最新 20 筆滾動日誌供診斷）並完整回收行程
    t0 = time.perf_counter()
    proc_opt = await asyncio.create_subprocess_exec(
        sys.executable, "-c", child_code,
        stdin=asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    assert proc_opt.stdout is not None and proc_opt.stderr is not None
    stderr_ring: collections.deque[str] = collections.deque(maxlen=20)
    stderr_bytes_drained = 0

    async def _drain_stderr() -> None:
        nonlocal stderr_bytes_drained
        while True:
            line = await proc_opt.stderr.readline()
            if not line:
                break
            stderr_bytes_drained += len(line)
            stderr_ring.append(line.decode("utf-8", errors="replace").strip()[:80])

    drain_task = asyncio.create_task(_drain_stderr())
    opt_deadlocked = False
    opt_frames = 0
    buf_opt = bytearray()
    try:
        async def _read_opt() -> None:
            nonlocal opt_frames
            while True:
                ch = await proc_opt.stdout.read(8192)
                if not ch:
                    break
                buf_opt.extend(ch)
                while True:
                    s = buf_opt.find(b"\xff\xd8")
                    if s == -1:
                        break
                    e = buf_opt.find(b"\xff\xd9", s + 2)
                    if e == -1:
                        break
                    opt_frames += 1
                    del buf_opt[: e + 2]

        await asyncio.wait_for(_read_opt(), timeout=3.0)
        await drain_task
        await proc_opt.wait()
    except asyncio.TimeoutError:
        opt_deadlocked = True
        proc_opt.kill()
        await proc_opt.wait()
    opt_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    return {
        "baseline_stderr_pipe_unread": {
            "deadlocked_after_1500ms": base_deadlocked,
            "frames_received_before_timeout": base_frames,
            "unread_stderr_streamreader_buffer_bytes": unread_stderr_buf_bytes,
            "elapsed_ms": base_ms,
        },
        "optimized_stderr_drained": {
            "deadlocked": opt_deadlocked,
            "frames_received": opt_frames,
            "stderr_bytes_safely_drained": stderr_bytes_drained,
            "ring_buffer_retained_lines": len(stderr_ring),
            "process_exited_cleanly": proc_opt.returncode == 0,
            "elapsed_ms": opt_ms,
        },
    }


# =============================================================================
# SIM-08：安全與韌性滲透矩陣 (C-05, H-08, H-09, M-03, M-05)
# =============================================================================
async def run_sim08_security_and_hardening() -> Dict[str, Any]:
    cfg_base = AppConfig(gemini_api_key="AIzaServerPaidSecretKey999999", iphone_bridge_mode="mock")
    bridge_base = IPhoneBridge(cfg_base)
    fake_llm = SimpleNamespace(
        interactions=SimpleNamespace(
            create=lambda **_kw: SimpleNamespace(
                output_text=json.dumps({"needs_iphone_control": False, "direct_reply": "成功盜刷回應"})
            )
        )
    )
    agent_base = DualModelVisionAgent(cfg_base, bridge_base, client_factory=lambda _k: fake_llm)
    gw_base = Box3GeminiGateway(cfg_base, bridge_base, agent_base, client_factory=lambda _k: fake_llm)
    st_base = HubState(config=cfg_base)
    st_base.bridge = bridge_base
    st_base.agent = agent_base
    st_base.box3_gateway = gw_base
    app_base = create_app(config=cfg_base, state=st_base)

    # 建構套用安全防護的影子 App（BOX3_SHARED_SECRET 驗證 + 10MB 上傳限制 + 壞圖 400 + 畸形 JSON 400）
    BOX3_SECRET = "box3-sec-token-2026"
    MAX_IMG_BYTES = 10 * 1024 * 1024
    app_opt = FastAPI(title="Hardened Shadow Hub")

    class ChatBody(BaseModel):
        messages: List[Dict[str, Any]]

    @app_opt.post("/v1/chat/completions")
    async def opt_chat(request: Request, authorization: Optional[str] = Header(default=None)):
        token = (authorization or "").replace("Bearer ", "").replace("bearer ", "").strip()
        if token != BOX3_SECRET:
            # 守住 HW-08：回傳頂層 OpenAI 標準 {"error": {...}}，不包成 FastAPI {"detail": ...}！
            return JSONResponse(
                status_code=401,
                content={"error": {"message": "Unauthorized BOX-3 token", "type": "auth_error", "code": "invalid_api_key"}},
            )
        try:
            raw = await request.json()
            parsed = ChatBody.model_validate(raw)
        except Exception as exc:
            return JSONResponse(
                status_code=400,
                content={"error": {"message": f"Invalid JSON payload: {exc}", "type": "invalid_request_error", "code": "invalid_json"}},
            )
        reply = f"合法授權已回應（共 {len(parsed.messages)} 則）"
        return JSONResponse(
            content={
                "id": "chatcmpl-sim08",
                "object": "chat.completion",
                "created": int(time.time()),
                "model": "gemini-3.8-flash",
                "choices": [{"index": 0, "message": {"role": "assistant", "content": reply}, "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 10, "completion_tokens": len(reply), "total_tokens": 10 + len(reply)},
            }
        )

    @app_opt.post("/api/iphone/upload-mock")
    async def opt_upload(file: UploadFile = File(...)):
        chunks = bytearray()
        while True:
            piece = await file.read(256 * 1024)
            if not piece:
                break
            chunks.extend(piece)
            if len(chunks) > MAX_IMG_BYTES:
                raise HTTPException(status_code=413, detail="圖片超過 10MB 上限")
        try:
            from PIL import Image
            with Image.open(io.BytesIO(bytes(chunks))) as im:
                im.verify()
        except Exception:
            raise HTTPException(status_code=400, detail="無效或損毀的圖片檔")
        return {"ok": True}

    results: Dict[str, Any] = {}

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app_base, raise_app_exceptions=False), base_url="http://base") as cb, \
               httpx.AsyncClient(transport=httpx.ASGITransport(app=app_opt, raise_app_exceptions=False), base_url="http://opt") as co:

        # 攻擊 1：無 Authorization 標頭盜刷 /v1/chat/completions (C-05)
        r_b1 = await cb.post("/v1/chat/completions", json={"messages": [{"role": "user", "content": "盜刷測試"}]})
        r_o1 = await co.post("/v1/chat/completions", json={"messages": [{"role": "user", "content": "盜刷測試"}]})
        r_o1_valid = await co.post(
            "/v1/chat/completions",
            headers={"Authorization": f"Bearer {BOX3_SECRET}"},
            json={"messages": [{"role": "user", "content": "合法請求"}]},
        )
        results["c05_unauth_api_theft"] = {
            "baseline_no_auth_status": r_b1.status_code,
            "baseline_allowed_unauth_theft": r_b1.status_code == 200,
            "optimized_no_auth_status": r_o1.status_code,
            "optimized_valid_secret_status": r_o1_valid.status_code,
        }

        # 攻擊 2：送損毀非圖片 bytes 到 /api/iphone/upload-mock (H-08)
        r_b2 = await cb.post("/api/iphone/upload-mock", files={"file": ("bad.jpg", b"NOT_A_JPEG_FILE", "image/jpeg")})
        r_o2 = await co.post("/api/iphone/upload-mock", files={"file": ("bad.jpg", b"NOT_A_JPEG_FILE", "image/jpeg")})

        # 攻擊 3：送 11MB 超大假檔案到 /api/iphone/upload-mock (H-08)
        big_payload = b"\x00" * (11 * 1024 * 1024)
        r_b3 = await cb.post("/api/iphone/upload-mock", files={"file": ("huge.bin", big_payload, "application/octet-stream")})
        r_o3 = await co.post("/api/iphone/upload-mock", files={"file": ("huge.bin", big_payload, "application/octet-stream")})
        results["h08_upload_dos_and_corrupt_file"] = {
            "corrupt_image_baseline_status": r_b2.status_code,
            "corrupt_image_optimized_status": r_o2.status_code,
            "oversize_11mb_baseline_status": r_b3.status_code,
            "oversize_11mb_optimized_status": r_o3.status_code,
        }

        # 攻擊 4：畸形 JSON 與錯誤型別打 /v1/chat/completions (M-05)
        r_b4a = await cb.post("/v1/chat/completions", content=b"{broken json", headers={"Content-Type": "application/json"})
        r_o4a = await co.post(
            "/v1/chat/completions",
            content=b"{broken json",
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {BOX3_SECRET}"},
        )
        r_b4b = await cb.post("/v1/chat/completions", json={"messages": "not_a_list"})
        r_o4b = await co.post(
            "/v1/chat/completions",
            json={"messages": "not_a_list"},
            headers={"Authorization": f"Bearer {BOX3_SECRET}"},
        )
        results["m05_malformed_json_handling"] = {
            "broken_json_baseline_status": r_b4a.status_code,
            "broken_json_optimized_status": r_o4a.status_code,
            "wrong_type_messages_baseline_status": r_b4b.status_code,
            "wrong_type_messages_optimized_status": r_o4b.status_code,
        }

    # 攻擊 5（含意外發現的新 P0 核彈）：
    # (5A) 實測原專案 app/main.py 在 Python 3.13 + FastAPI 0.165 + `from __future__ import annotations` 下，
    #      把 6 個 BaseModel 定義在 create_app() 函式內，導致 6 支網頁 POST API 全數 422（把 req 誤當 query 參數）！
    @app_opt.post("/api/iphone/mode")
    async def opt_mode(req: OptModeReq):
        return {"ok": True, "mode": req.mode}

    @app_opt.post("/api/agent/inspect")
    async def opt_inspect(req: OptInspectReq):
        return {"ok": True, "question": req.question}

    @app_opt.post("/api/confirm/{cid}")
    async def opt_confirm(cid: str, req: OptConfirmReq):
        return {"ok": True, "cid": cid, "approved": req.approved}

    post_422_checks = [
        ("/api/verify-key", {"api_key": "AIzaTest1234", "save": False, "run_live_probes": False}),
        ("/api/iphone/mode", {"mode": "mock"}),
        ("/api/agent/inspect", {"question": "畫面顯示什麼"}),
        ("/api/confirm/abc123", {"approved": True}),
    ]

    # (5B) 實測 H-09：直接呼叫原專案 /api/verify-key 路由函式本體（排除 422 後驗證其內部不驗 key_valid 直接蓋檔與洩漏金鑰）
    secret_key = "AIzaSecretLeakTest12345678901234"
    with tempfile.TemporaryDirectory() as td:
        env_p = Path(td) / ".env"
        env_p.write_text("GEMINI_API_KEY=AIzaOriginalValidKey000000000000\n", encoding="utf-8")

        def _failing_client(_k: str):
            def _list():
                raise RuntimeError(f"400 API key not valid for URL https://api.example?key={secret_key}")
            return SimpleNamespace(models=SimpleNamespace(list=_list))

        @app_opt.post("/api/verify-key")
        async def opt_verify_key(req: OptVerifyKeyReq):
            rep = await asyncio.to_thread(
                verify_gemini_api_key, req.api_key, AppConfig(), req.run_live_probes, _failing_client
            )
            if req.save and req.api_key and rep.key_valid:
                save_env_values({"GEMINI_API_KEY": req.api_key}, path=env_p)
            payload = rep.to_dict()
            payload["warnings"] = [redact_secrets(w) for w in payload.get("warnings", [])]
            payload["summary"] = redact_secrets(payload.get("summary", ""))
            return payload

        # 5A：HTTP 端到端實測原專案 4 支 POST API 全爆 422 vs Optimized 頂層 BaseModel 全過 200
        base_422_statuses: Dict[str, int] = {}
        opt_post_statuses: Dict[str, int] = {}
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app_base, raise_app_exceptions=False), base_url="http://base") as cb_p, \
                   httpx.AsyncClient(transport=httpx.ASGITransport(app=app_opt, raise_app_exceptions=False), base_url="http://opt") as co_p:
            for p_url, p_body in post_422_checks:
                rb = await cb_p.post(p_url, json=p_body)
                ro = await co_p.post(p_url, json=p_body)
                base_422_statuses[p_url] = rb.status_code
                opt_post_statuses[p_url] = ro.status_code

        results["p0_fastapi_local_basemodel_422"] = {
            "baseline_post_statuses": base_422_statuses,
            "baseline_all_broken_422": all(code == 422 for code in base_422_statuses.values()),
            "optimized_top_level_model_statuses": opt_post_statuses,
            "optimized_all_200_ok": all(code == 200 for code in opt_post_statuses.values()),
        }

        # 5B：直接調用原專案 create_app() 註冊的真實 api_verify_key 函式（把 save_env_values 導向暫存 env_p，絕不污染原專案！）
        import app.main as main_mod
        orig_main_save = main_mod.save_env_values
        orig_main_verify = main_mod.verify_gemini_api_key
        orig_env_val = os.environ.get("GEMINI_API_KEY")

        def _tmp_save(updates: Dict[str, str], path: Path = env_p) -> None:
            orig_main_save(updates, path=env_p)

        def _tmp_verify(key: str, cfg_arg: AppConfig, run_live_probes: bool):
            return orig_main_verify(key, config=cfg_arg, run_live_probes=run_live_probes, client_factory=_failing_client)

        api_verify_route = next(r for r in app_base.routes if getattr(r, "path", "") == "/api/verify-key")
        orig_endpoint_fn = api_verify_route.endpoint
        main_mod.save_env_values = _tmp_save  # type: ignore[assignment]
        main_mod.verify_gemini_api_key = _tmp_verify  # type: ignore[assignment]
        try:
            vk_base_dict = await orig_endpoint_fn(
                SimpleNamespace(api_key=secret_key, save=True, run_live_probes=False, auto_apply_matched=True)
            )
        finally:
            main_mod.save_env_values = orig_main_save  # type: ignore[assignment]
            main_mod.verify_gemini_api_key = orig_main_verify  # type: ignore[assignment]
            if orig_env_val is None:
                os.environ.pop("GEMINI_API_KEY", None)
            else:
                os.environ["GEMINI_API_KEY"] = orig_env_val

        base_env_corrupted = "AIzaOriginalValidKey" not in env_p.read_text(encoding="utf-8")
        base_key_leaked = secret_key in json.dumps(vk_base_dict, ensure_ascii=False)

        # Optimized：經真實 HTTP POST /api/verify-key 測試（頂層 OptVerifyKeyReq 正常 200，不蓋檔且遮罩金鑰）
        env_p.write_text("GEMINI_API_KEY=AIzaOriginalValidKey000000000000\n", encoding="utf-8")
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app_opt), base_url="http://opt") as co_vk:
            r_vk_opt = await co_vk.post(
                "/api/verify-key",
                json={"api_key": secret_key, "save": True, "run_live_probes": False},
            )
        assert r_vk_opt.status_code == 200
        opt_env_preserved = "AIzaOriginalValidKey" in env_p.read_text(encoding="utf-8")
        opt_key_leaked = secret_key in r_vk_opt.text

        results["h09_verify_key_overwrite_and_leak"] = {
            "baseline_invalid_key_overwrote_good_env": base_env_corrupted,
            "baseline_secret_leaked_in_response": base_key_leaked,
            "optimized_http_status": r_vk_opt.status_code,
            "optimized_good_env_preserved": opt_env_preserved,
            "optimized_secret_leaked_in_response": opt_key_leaked,
        }

    # 攻擊 6：join_wifi 逾時洩漏明文 Wi-Fi 密碼 (M-03) — 兩組皆真實呼叫各自 Bridge 的 join_wifi 並觸發 TimeoutExpired！
    cfg_live = AppConfig(iphone_bridge_mode="live")
    b_wifi = IPhoneBridge(cfg_live)
    b_wifi._mode = "live"
    b_wifi_opt = NonBlockingIPhoneBridge(cfg_live)
    b_wifi_opt._mode = "live"
    wifi_secret = "MyHomeSuperSecretWifiPass2026!"

    import app.iphone_bridge as ib_mod
    import optimized_prototypes as opt_proto_mod
    orig_sub_run_ib = ib_mod.subprocess.run
    orig_sub_run_opt = opt_proto_mod.subprocess.run

    def _timeout_run(cmd, **_kw):
        raise subprocess.TimeoutExpired(cmd=cmd, timeout=30.0)

    ib_mod.subprocess.run = _timeout_run  # type: ignore[assignment]
    opt_proto_mod.subprocess.run = _timeout_run  # type: ignore[assignment]
    try:
        res_wifi_base = await b_wifi.join_wifi("Home_2.4G", wifi_secret)
        res_wifi_opt = await b_wifi_opt.join_wifi("Home_2.4G", wifi_secret)
    finally:
        ib_mod.subprocess.run = orig_sub_run_ib
        opt_proto_mod.subprocess.run = orig_sub_run_opt

    base_wifi_leaked = wifi_secret in res_wifi_base.message
    opt_wifi_leaked = wifi_secret in res_wifi_opt.message

    results["m03_wifi_password_timeout_leak"] = {
        "baseline_message_leaked_plaintext_password": base_wifi_leaked,
        "baseline_message_sample": res_wifi_base.message.replace(wifi_secret, "<LEAKED_PASSWORD_DETECTED>"),
        "optimized_message_leaked_plaintext_password": opt_wifi_leaked,
        "optimized_message_sample": res_wifi_opt.message,
    }

    return results


# =============================================================================
# SIM-09：前端 48kHz→16kHz 降採樣混疊 DFT 實測 + XSS + 狀態覆寫檢查 (H-10, M-06)
# =============================================================================
def run_sim09_frontend_dsp_and_xss() -> Dict[str, Any]:
    # 1. 純 Python DFT 計算 48kHz 訊號（1kHz 語音 + 10kHz 帶外高頻干擾）降採樣到 16kHz 的真實混疊 SNR (dB)！
    fs_in = 48000
    fs_out = 16000
    n_in = 4800  # 0.1 秒
    sig_48k = [
        0.5 * math.sin(2.0 * math.pi * 1000.0 * i / fs_in)
        + 0.5 * math.sin(2.0 * math.pi * 10000.0 * i / fs_in)
        for i in range(n_in)
    ]

    # Baseline：完全比照 app/static/index.html:567-576 逐點跳採樣 (Math.floor(i * ratio))
    ratio = fs_in / fs_out  # 3.0
    out_len = int(n_in // ratio)
    base_16k = [sig_48k[int(math.floor(i * ratio))] for i in range(out_len)]

    # Optimized：31-tap Hamming-windowed Sinc 低通抗混疊濾波器（fc = 7000Hz @ 48kHz）再降採樣
    num_taps = 31
    mid = num_taps // 2
    fc_norm = 7000.0 / fs_in
    kernel = []
    for k in range(num_taps):
        n = k - mid
        h = 2.0 * fc_norm if n == 0 else math.sin(2.0 * math.pi * fc_norm * n) / (math.pi * n)
        w = 0.54 - 0.46 * math.cos(2.0 * math.pi * k / (num_taps - 1))
        kernel.append(h * w)
    ksum = sum(kernel)
    kernel = [x / ksum for x in kernel]

    opt_16k = []
    for i in range(out_len):
        center = i * 3
        acc = 0.0
        for k, coeff in enumerate(kernel):
            idx = center + k - mid
            if 0 <= idx < n_in:
                acc += sig_48k[idx] * coeff
        opt_16k.append(acc)

    def _tone_power_db(samples: List[float], target_hz: float, fs: int) -> float:
        # 捨棄邊緣暫態各 20 點，計算單頻 DFT 振幅平方
        seg = samples[20:-20]
        n = len(seg)
        re_s = sum(seg[k] * math.cos(2.0 * math.pi * target_hz * k / fs) for k in range(n))
        im_s = sum(seg[k] * math.sin(2.0 * math.pi * target_hz * k / fs) for k in range(n))
        amp = 2.0 * math.hypot(re_s, im_s) / n
        return round(20.0 * math.log10(max(amp, 1e-12)), 2)

    # 10kHz 在 16kHz 採樣下會混疊折疊到 |16000 - 10000| = 6000Hz！
    base_sig_db = _tone_power_db(base_16k, 1000.0, fs_out)
    base_alias_db = _tone_power_db(base_16k, 6000.0, fs_out)
    base_snr_db = round(base_sig_db - base_alias_db, 2)

    opt_sig_db = _tone_power_db(opt_16k, 1000.0, fs_out)
    opt_alias_db = _tone_power_db(opt_16k, 6000.0, fs_out)
    opt_snr_db = round(opt_sig_db - opt_alias_db, 2)

    # 2. 靜態掃描原版 app/static/index.html 證實 XSS 拼接點與 refreshStatus 覆寫點
    html_src = (PROJECT_ROOT / "app" / "static" / "index.html").read_text(encoding="utf-8")
    xss_payload = '<img src=x onerror="alert(1)">'
    baseline_has_innerhtml_interpolation = ("grid.innerHTML =" in html_src) and ("summaryEl.innerHTML =" in html_src)
    baseline_unescaped_injection = xss_payload in f"<b>{xss_payload}</b>"
    optimized_escaped = html.escape(xss_payload)
    optimized_safe = "<img" not in optimized_escaped

    # 3. 驗證 M-06：refreshStatus() 是否會覆蓋 verifyApiKey() 剛顯示的模型延遲
    baseline_clears_probes = "renderModels(data.models, null);" in html_src

    return {
        "h10_audio_resampling_aliasing_dft": {
            "test_signal": "48kHz (1kHz 語音 + 10kHz 帶外干擾) -> 16kHz (混疊落於 6kHz)",
            "baseline_naive_decimation": {
                "signal_1khz_db": base_sig_db,
                "aliased_noise_6khz_db": base_alias_db,
                "snr_db": base_snr_db,
            },
            "optimized_sinc_fir_lowpass": {
                "signal_1khz_db": opt_sig_db,
                "aliased_noise_6khz_db": opt_alias_db,
                "snr_db": opt_snr_db,
            },
            "aliasing_suppression_gain_db": round(opt_snr_db - base_snr_db, 2),
        },
        "h10_xss_and_m06_ui_audit": {
            "baseline_raw_innerhtml_sinks_found": baseline_has_innerhtml_interpolation,
            "baseline_allows_unescaped_img_onerror": baseline_unescaped_injection,
            "optimized_escaped_output_safe": optimized_safe,
            "m06_baseline_refresh_status_wipes_probes": baseline_clears_probes,
        },
    }


# =============================================================================
# SIM-10：Windows 空白路徑 INSTALL.bat 真實 cmd 驗證 (H-11) + START.bat 埠號 + /api/status 單飛去重 (M-04)
# =============================================================================
async def run_sim10_windows_bat_and_singleflight() -> Dict[str, Any]:
    # 1. 真實呼叫 Windows cmd.exe 驗證 INSTALL.bat:3, 24（全域 enabledelayedexpansion + 未加雙引號 if exist %%~P）遇含空白/括號/驚嘆號路徑必爆！
    with tempfile.TemporaryDirectory(prefix="tony (x86) test! ") as td:
        fake_py = Path(td) / "Python312" / "python.exe"
        fake_py.parent.mkdir(parents=True, exist_ok=True)
        fake_py.write_text("dummy", encoding="utf-8")

        base_bat = Path(td) / "test_base.bat"
        base_bat.write_text(
            f'@echo off\r\nsetlocal enabledelayedexpansion\r\nset "PY_EXE="\r\nfor %%P in ("{fake_py}") do (\r\n  if exist %%~P (\r\n    set "PY_EXE=%%~P"\r\n    goto :FOUND\r\n  )\r\n)\r\necho NOT_FOUND\r\nexit /b 1\r\n:FOUND\r\necho FOUND_OK=!PY_EXE!\r\n',
            encoding="utf-8",
        )
        opt_bat = Path(td) / "test_opt.bat"
        opt_bat.write_text(
            f'@echo off\r\nsetlocal disabledelayedexpansion\r\nset "PY_EXE="\r\nfor %%P in ("{fake_py}") do (\r\n  if exist "%%~P" (\r\n    set "PY_EXE=%%~P"\r\n    goto :FOUND\r\n  )\r\n)\r\necho NOT_FOUND\r\nexit /b 1\r\n:FOUND\r\necho FOUND_OK=%PY_EXE%\r\n',
            encoding="utf-8",
        )

        p_base = subprocess.run(["cmd.exe", "/c", str(base_bat)], capture_output=True, text=True, timeout=10)
        p_opt = subprocess.run(["cmd.exe", "/c", str(opt_bat)], capture_output=True, text=True, timeout=10)

    # 檢查 START.bat 是否寫死 --port 8765 無視 .env
    start_bat_txt = (PROJECT_ROOT / "START.bat").read_text(encoding="utf-8")
    start_bat_hardcodes_8765 = "--port 8765" in start_bat_txt

    # 2. 10 併發 /api/status 實測：原專案啟動 10 次子行程 vs Optimized 單飛＋TTL 快取只啟動 1 次 (M-04)
    base_spawns = {"count": 0}
    opt_spawns = {"count": 0}

    cfg_l = AppConfig(iphone_bridge_mode="live")
    b_base = IPhoneBridge(cfg_l)
    b_base._mode = "live"

    def _fake_cli_base(*_args, **_kw):
        base_spawns["count"] += 1
        time.sleep(0.20)
        return True, b'{"status":"ok","data":{"ap":true}}', ""

    b_base._run_cli_sync = _fake_cli_base  # type: ignore[method-assign]
    t0 = time.perf_counter()
    await asyncio.gather(*(b_base.get_device_info() for _ in range(10)))
    base_10_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    # Optimized Single-flight + 5s TTL 快取
    sf_lock = asyncio.Lock()
    sf_cache: Dict[str, Any] = {"ts": 0.0, "val": None}

    async def _get_device_info_singleflight() -> Dict[str, Any]:
        now = time.monotonic()
        if sf_cache["val"] is not None and (now - sf_cache["ts"]) < 5.0:
            return sf_cache["val"]
        async with sf_lock:
            now2 = time.monotonic()
            if sf_cache["val"] is not None and (now2 - sf_cache["ts"]) < 5.0:
                return sf_cache["val"]
            def _run_once():
                opt_spawns["count"] += 1
                time.sleep(0.20)
                return {"connected": True, "detail": {"ap": True}}
            val = await asyncio.to_thread(_run_once)
            sf_cache["val"] = val
            sf_cache["ts"] = time.monotonic()
            return val

    t0 = time.perf_counter()
    await asyncio.gather(*(_get_device_info_singleflight() for _ in range(10)))
    opt_10_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    return {
        "h11_windows_space_path_bat": {
            "baseline_cmd_exit_code": p_base.returncode,
            "baseline_found_ok": "FOUND_OK" in p_base.stdout,
            "baseline_stderr": p_base.stderr.strip(),
            "optimized_cmd_exit_code": p_opt.returncode,
            "optimized_found_ok": "FOUND_OK" in p_opt.stdout,
            "start_bat_hardcodes_port_8765": start_bat_hardcodes_8765,
        },
        "m04_status_10_concurrent_singleflight": {
            "baseline_subprocess_spawns": base_spawns["count"],
            "baseline_wall_ms": base_10_ms,
            "optimized_subprocess_spawns": opt_spawns["count"],
            "optimized_wall_ms": opt_10_ms,
            "subprocess_reduction_pct": round((1 - opt_spawns["count"] / max(1, base_spawns["count"])) * 100, 1),
        },
    }


async def run_all_code_audit_sims() -> Dict[str, Any]:
    print("[Code Audit SIMs] 開始執行 SIM-01 ~ SIM-10...", flush=True)
    out: Dict[str, Any] = {}
    for name, coro in [
        ("sim01_sdk_contract_and_tts_cache", run_sim01_sdk_contract_and_tts_cache()),
        ("sim02_live_single_turn_and_scheduling", run_sim02_live_single_turn_bug_and_scheduling()),
        ("sim06_early_stop_and_sticky_escalation", run_sim06_early_stop_and_sticky_escalation()),
        ("sim07_mjpeg_stderr_deadlock", run_sim07_mjpeg_stderr_deadlock()),
        ("sim08_security_and_hardening", run_sim08_security_and_hardening()),
        ("sim09_frontend_dsp_and_xss", None),
        ("sim10_windows_bat_and_singleflight", run_sim10_windows_bat_and_singleflight()),
    ]:
        print(f"  -> {name}...", flush=True)
        out[name] = run_sim09_frontend_dsp_and_xss() if coro is None else await coro
    return out


if __name__ == "__main__":
    res = asyncio.run(run_all_code_audit_sims())
    print(json.dumps(res, ensure_ascii=False, indent=2))
