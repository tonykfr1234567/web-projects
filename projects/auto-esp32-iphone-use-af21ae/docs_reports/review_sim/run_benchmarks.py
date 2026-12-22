r"""
ESP32-S3-BOX-3B × Seeed XIAO ESP32S3 × Gemini 三核 iPhone Agent
端到端實機情境模擬與 A/B 優化壓測主腳本（唯讀原專案，零污染）。

執行方式：
  %USERPROFILE%\.gemini\antigravity\scratch\esp32-box3-iphone-agent\.venv\Scripts\python.exe run_benchmarks.py
"""

from __future__ import annotations

import asyncio
import base64
import io
import json
import os
import platform
import random
import struct
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path
from types import SimpleNamespace
from typing import Any, AsyncIterator, Dict, List, Optional, Tuple

import httpx
from fastapi import FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse, Response
from PIL import Image

SIM_DIR = Path(__file__).resolve().parent
if str(SIM_DIR) not in sys.path:
    sys.path.insert(0, str(SIM_DIR))

from sim_common import (
    PROJECT_ROOT,
    EventLoopStallMonitor,
    SimulatedNetworkGeminiClient,
    UvicornLocalServer,
    encode_jpeg_bytes,
    estimate_gemini_image_tokens,
    make_realistic_iphone_image,
    make_realistic_wav,
    probe_mp3_bytes,
)
from optimized_prototypes import (
    FrameDeduplicator,
    NonBlockingIPhoneBridge,
    OptimizedBox3Gateway,
    OptimizedVisionAgent,
    ResilientLiveVoiceVisionBridge,
    SafeMJPEGParser,
    convert_wav_to_mp3_optimized_async,
    is_dangerous_action_v2,
    parse_jpeg_dimensions_fast,
    parse_voice_safety_intent,
    safe_parse_json,
    stream_wav_to_mp3_ttfb_async,
)
from sim_code_audit_cases import run_all_code_audit_sims
from sim_hw_protocol_cases import run_all_hw_protocol_sims

# 載入原專案正式模組（唯讀引用，絕不修改原專案檔案）
from app.box3_openai_compat import Box3GeminiGateway, convert_wav_to_mp3
from app.config import AppConfig, get_lan_ip, validate_box3_base_url
from app.iphone_bridge import IPhoneBridge, ScreenFrame
from app.live_session import LiveVoiceVisionBridge
from app.main import HubState, create_app
from app.vision_agent import (
    AgentRunResult,
    DualModelVisionAgent,
    PendingConfirmation,
    is_dangerous_action,
    norm_to_pixel,
)


# =============================================================================
# 模擬 1：BOX-3 三段式語音流程 + MP3 規格 + HTTP Header + 事件迴圈阻塞實測
# =============================================================================
def _build_optimized_shadow_app(
    cfg: AppConfig,
    bridge: NonBlockingIPhoneBridge,
    gateway: OptimizedBox3Gateway,
) -> FastAPI:
    """建置與原專案介面完全一致的影子 FastAPI App，用於公平 A/B 實測。"""
    app = FastAPI(title="Shadow Optimized Hub")
    lan_cache: Dict[str, Any] = {"ts": 0.0, "ip": "127.0.0.1"}

    @app.middleware("http")
    async def normalize_slashes(request: Request, call_next):
        raw = request.scope.get("path", "")
        if "//" in raw:
            import re
            request.scope["path"] = re.sub(r"/+", "/", raw)
        return await call_next(request)

    @app.get("/api/status")
    async def status():
        now = time.monotonic()
        if now - lan_cache["ts"] > 30.0:
            lan_cache["ip"] = await asyncio.to_thread(get_lan_ip)
            lan_cache["ts"] = now
        return {
            "lan_ip": lan_cache["ip"],
            "iphone_bridge": await bridge.get_device_info(),
        }

    @app.get("/api/iphone/frame.jpg")
    async def frame():
        f = await bridge.capture_screenshot(force_fresh=False)
        return Response(content=f.jpeg_bytes, media_type="image/jpeg")

    @app.post("/api/iphone/upload-mock")
    async def upload_mock(file: UploadFile = File(...)):
        raw = await file.read()
        f = await bridge.set_uploaded_screenshot_async(raw)
        return {"ok": True, "width": f.width, "height": f.height}

    @app.post("/v1/audio/transcriptions")
    async def stt(
        file: UploadFile = File(...),
        model: str = Form("whisper-1"),
        authorization: Optional[str] = Header(default=None),
    ):
        api_key = cfg.resolve_api_key(authorization) or "AIzaShadowKey"
        audio_bytes = await file.read()
        return JSONResponse(await gateway.handle_audio_transcription(audio_bytes, file.filename or "a.wav", api_key))

    @app.post("/v1/chat/completions")
    async def chat(request: Request, authorization: Optional[str] = Header(default=None)):
        api_key = cfg.resolve_api_key(authorization) or "AIzaShadowKey"
        body = await request.json()
        return JSONResponse(await gateway.handle_chat_completion(body.get("messages", []), api_key))

    @app.post("/v1/audio/speech")
    async def tts(request: Request, authorization: Optional[str] = Header(default=None)):
        api_key = cfg.resolve_api_key(authorization) or "AIzaShadowKey"
        body = await request.json()
        mp3 = await gateway.handle_audio_speech(str(body.get("input", "")), api_key)
        return Response(content=mp3, media_type="audio/mpeg")

    return app


async def run_scenario_1_box3_pipeline_and_stall() -> Dict[str, Any]:
    print("[Scenario 1] 執行 BOX-3 端到端語音管線、MP3 ffprobe 規格與事件迴圈阻塞實測...")
    wav_user_3s = make_realistic_wav(duration_sec=3.0, sample_rate=16000)
    wav_tts_4s = make_realistic_wav(duration_sec=4.0, sample_rate=24000)
    hi_res_img = make_realistic_iphone_image(1179, 2556, scene="home")
    hi_res_jpeg = encode_jpeg_bytes(hi_res_img, quality=85)

    # --- 1A. 真實 HTTP/1.1 端到端 3 輪管線對比 (Baseline vs Optimized) ---
    async def _bench_http_pipeline(is_optimized: bool) -> Dict[str, Any]:
        metrics: Dict[str, Any] = {}
        cfg = AppConfig(gemini_api_key="AIzaSimKey123456", iphone_bridge_mode="mock")

        def factory(_k: str) -> SimulatedNetworkGeminiClient:
            return SimulatedNetworkGeminiClient(
                metrics=metrics,
                wav_tts_bytes=wav_tts_4s,
                client_init_ms=28.0,
                upload_ms=160.0,
                delete_ms=65.0,
                stt_ms=240.0,
                chat_ms=290.0,
                tts_ms=340.0,
            )

        if not is_optimized:
            bridge = IPhoneBridge(cfg)
            bridge.set_uploaded_screenshot(hi_res_jpeg)
            agent = DualModelVisionAgent(cfg, bridge, client_factory=factory)
            gw = Box3GeminiGateway(cfg, bridge, agent, client_factory=factory)
            state = HubState(config=cfg)
            state.bridge = bridge
            state.agent = agent
            state.box3_gateway = gw
            app = create_app(config=cfg, state=state)
        else:
            bridge_opt = NonBlockingIPhoneBridge(cfg)
            bridge_opt.set_uploaded_screenshot(hi_res_jpeg)
            agent_opt = OptimizedVisionAgent(cfg, bridge_opt, client_factory=factory)
            gw_opt = OptimizedBox3Gateway(cfg, bridge_opt, agent_opt, client_factory=factory)
            app = _build_optimized_shadow_app(cfg, bridge_opt, gw_opt)

        srv = UvicornLocalServer(app)
        srv.start()
        rounds: List[Dict[str, Any]] = []
        headers_sample: Dict[str, str] = {}
        mp3_sample: bytes = b""
        try:
            async with httpx.AsyncClient(base_url=srv.base_url, timeout=30.0) as client:
                auth = {"Authorization": "Bearer AIzaSimKey123456"}
                for r_idx in range(3):
                    t_start = time.perf_counter()

                    t0 = time.perf_counter()
                    r1 = await client.post(
                        "/v1//audio/transcriptions",
                        headers=auth,
                        files={"file": ("record.wav", wav_user_3s, "audio/wav")},
                        data={"model": "whisper-1", "language": "zh", "response_format": "json"},
                    )
                    stt_ms = (time.perf_counter() - t0) * 1000.0
                    assert r1.status_code == 200
                    transcript = r1.json()["text"]

                    t0 = time.perf_counter()
                    r2 = await client.post(
                        "/v1/chat/completions",
                        headers=auth,
                        json={"model": "gpt-3.5-turbo", "messages": [{"role": "user", "content": transcript}]},
                    )
                    chat_ms = (time.perf_counter() - t0) * 1000.0
                    assert r2.status_code == 200
                    reply_text = r2.json()["choices"][0]["message"]["content"]

                    t0 = time.perf_counter()
                    r3 = await client.post(
                        "/v1/audio/speech",
                        headers=auth,
                        json={"model": "tts-1", "input": reply_text, "voice": "nova", "response_format": "mp3"},
                    )
                    tts_ms = (time.perf_counter() - t0) * 1000.0
                    assert r3.status_code == 200
                    total_ms = (time.perf_counter() - t_start) * 1000.0

                    if r_idx == 0:
                        headers_sample = {k.lower(): v for k, v in r3.headers.items()}
                        mp3_sample = r3.content

                    rounds.append({
                        "round": r_idx + 1,
                        "stt_ms": round(stt_ms, 2),
                        "chat_ms": round(chat_ms, 2),
                        "tts_and_mp3_ms": round(tts_ms, 2),
                        "e2e_total_ms": round(total_ms, 2),
                        "mp3_bytes": len(r3.content),
                    })
        finally:
            srv.stop()

        avg_stt = round(sum(x["stt_ms"] for x in rounds) / len(rounds), 2)
        avg_chat = round(sum(x["chat_ms"] for x in rounds) / len(rounds), 2)
        avg_tts = round(sum(x["tts_and_mp3_ms"] for x in rounds) / len(rounds), 2)
        avg_e2e = round(sum(x["e2e_total_ms"] for x in rounds) / len(rounds), 2)
        return {
            "rounds": rounds,
            "avg_stt_ms": avg_stt,
            "avg_chat_ms": avg_chat,
            "avg_tts_and_mp3_ms": avg_tts,
            "avg_e2e_total_ms": avg_e2e,
            "speech_http_headers": {
                "content_type": headers_sample.get("content-type"),
                "has_content_length": "content-length" in headers_sample,
                "content_length": int(headers_sample.get("content-length", "0")),
                "transfer_encoding": headers_sample.get("transfer-encoding", "none"),
            },
            "mp3_probe": probe_mp3_bytes(mp3_sample),
            "sdk_metrics_over_3_rounds": {
                "client_inits": metrics.get("client_inits", 0),
                "files_uploads": metrics.get("files_uploads", 0),
                "files_deletes": metrics.get("files_deletes", 0),
                "interactions_calls": metrics.get("interactions_calls", 0),
            },
        }

    baseline_http = await _bench_http_pipeline(is_optimized=False)
    optimized_http = await _bench_http_pipeline(is_optimized=True)

    # --- 1B. MP3 不同音訊長度與參數矩陣實測 (真實 ffmpeg + ffprobe) ---
    mp3_matrix: List[Dict[str, Any]] = []
    for dur in (2.0, 5.0, 12.0):
        wav_d = make_realistic_wav(duration_sec=dur, sample_rate=24000)

        # Baseline: 原專案 convert_wav_to_mp3 (64k, 22050Hz, 預設含 ID3v2/Xing)
        t0 = time.perf_counter()
        mp3_base = convert_wav_to_mp3(wav_d)
        ms_base = (time.perf_counter() - t0) * 1000.0
        p_base = probe_mp3_bytes(mp3_base)

        # Opt-1: 48k / 22050Hz / 無 ID3v2 & Xing
        t0 = time.perf_counter()
        mp3_opt48 = await convert_wav_to_mp3_optimized_async(wav_d, sample_rate=22050, bitrate="48k", strip_metadata=True)
        ms_opt48 = (time.perf_counter() - t0) * 1000.0
        p_opt48 = probe_mp3_bytes(mp3_opt48)

        # Opt-2: 32k / 16000Hz / 無 ID3v2 & Xing（最輕量高相容 ESP32 語音檔）
        t0 = time.perf_counter()
        mp3_opt32 = await convert_wav_to_mp3_optimized_async(wav_d, sample_rate=16000, bitrate="32k", strip_metadata=True)
        ms_opt32 = (time.perf_counter() - t0) * 1000.0
        p_opt32 = probe_mp3_bytes(mp3_opt32)

        # Opt-3: 非同步串流 TTFB 實測 (32k / 16000Hz)
        mp3_stream, ttfb_ms, stream_total_ms = await stream_wav_to_mp3_ttfb_async(wav_d, sample_rate=16000, bitrate="32k")

        mp3_matrix.append({
            "audio_duration_sec": dur,
            "input_wav_kb": round(len(wav_d) / 1024.0, 2),
            "baseline_64k_22k": {**p_base, "transcode_ms": round(ms_base, 2)},
            "opt_48k_22k_stripped": {
                **p_opt48,
                "transcode_ms": round(ms_opt48, 2),
                "size_reduction_pct": round((1 - p_opt48["size_bytes"] / p_base["size_bytes"]) * 100, 2),
            },
            "opt_32k_16k_stripped": {
                **p_opt32,
                "transcode_ms": round(ms_opt32, 2),
                "size_reduction_pct": round((1 - p_opt32["size_bytes"] / p_base["size_bytes"]) * 100, 2),
            },
            "opt_streaming_32k_16k": {
                "ttfb_ms": ttfb_ms,
                "total_ms": stream_total_ms,
                "size_bytes": len(mp3_stream),
                "ttfb_vs_baseline_buffered_reduction_pct": round((1 - ttfb_ms / max(0.1, ms_base)) * 100, 2),
            },
        })

    # --- 1C. 同事件迴圈併發 Event-Loop Stall 實測 (ASGI 直接壓測同一個 asyncio loop) ---
    async def _bench_event_loop_stall(is_optimized: bool) -> Dict[str, Any]:
        metrics: Dict[str, Any] = {}
        cfg = AppConfig(gemini_api_key="AIzaSimKey123456", iphone_bridge_mode="mock")
        # 網路延遲設極小，專注放大測出「本機同步 CPU / 磁碟 / Socket I/O 阻塞事件迴圈」的真實 stall！
        factory = lambda _k: SimulatedNetworkGeminiClient(
            metrics=metrics, wav_tts_bytes=wav_tts_4s,
            client_init_ms=0.0, upload_ms=0.0, delete_ms=0.0, stt_ms=5.0, chat_ms=5.0, tts_ms=5.0,
        )
        if not is_optimized:
            bridge = IPhoneBridge(cfg)
            bridge.set_uploaded_screenshot(hi_res_jpeg)
            agent = DualModelVisionAgent(cfg, bridge, client_factory=factory)
            gw = Box3GeminiGateway(cfg, bridge, agent, client_factory=factory)
            state = HubState(config=cfg)
            state.bridge = bridge
            state.agent = agent
            state.box3_gateway = gw
            app = create_app(config=cfg, state=state)
        else:
            bridge_opt = NonBlockingIPhoneBridge(cfg)
            bridge_opt.set_uploaded_screenshot(hi_res_jpeg)
            agent_opt = OptimizedVisionAgent(cfg, bridge_opt, client_factory=factory)
            gw_opt = OptimizedBox3Gateway(cfg, bridge_opt, agent_opt, client_factory=factory)
            app = _build_optimized_shadow_app(cfg, bridge_opt, gw_opt)

        monitor = EventLoopStallMonitor(interval_sec=0.005)
        transport = httpx.ASGITransport(app=app)
        monitor.start()
        t0 = time.perf_counter()
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            tasks = []
            # 模擬多工負載：8 次大圖畫面輪詢 + 3 次大圖上傳重編碼 + 4 次狀態查詢 + 2 次 TTS 轉 MP3
            for _ in range(8):
                tasks.append(client.get("/api/iphone/frame.jpg"))
            for _ in range(3):
                tasks.append(client.post("/api/iphone/upload-mock", files={"file": ("s.jpg", hi_res_jpeg, "image/jpeg")}))
            for _ in range(4):
                tasks.append(client.get("/api/status"))
            for _ in range(2):
                tasks.append(
                    client.post(
                        "/v1/audio/speech",
                        headers={"Authorization": "Bearer AIzaSimKey123456"},
                        json={"input": "測試語音轉碼並發事件迴圈延遲表現"},
                    )
                )
            responses = await asyncio.gather(*tasks)
            ok_count = sum(1 for r in responses if r.status_code == 200)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        stall_stats = await monitor.stop_and_summarize()
        return {
            "total_requests": len(tasks),
            "ok_requests": ok_count,
            "wall_time_ms": round(elapsed_ms, 2),
            "event_loop_stall": stall_stats,
        }

    stall_baseline = await _bench_event_loop_stall(is_optimized=False)
    stall_optimized = await _bench_event_loop_stall(is_optimized=True)

    # 補測 H-02：連續 10 次抓 1179x2556 截圖縮至 540px，Baseline 無快取 vs Optimized (sha256, max_width) 快取耗時
    cfg_cache = AppConfig(iphone_bridge_mode="mock")
    b_nocache = IPhoneBridge(cfg_cache)
    b_nocache.set_uploaded_screenshot(hi_res_jpeg)
    t0 = time.perf_counter()
    for _ in range(10):
        await b_nocache.capture_screenshot(max_width=540, force_fresh=False)
    nocache_10_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    b_cached = NonBlockingIPhoneBridge(cfg_cache)
    await b_cached.set_uploaded_screenshot_async(hi_res_jpeg)
    t0 = time.perf_counter()
    for _ in range(10):
        await b_cached.capture_screenshot(max_width=540, force_fresh=False)
    cached_10_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    return {
        "pipeline_http_a_b": {
            "baseline": baseline_http,
            "optimized": optimized_http,
            "e2e_latency_improvement_pct": round(
                (1 - optimized_http["avg_e2e_total_ms"] / baseline_http["avg_e2e_total_ms"]) * 100, 2
            ),
            "stt_latency_improvement_pct": round(
                (1 - optimized_http["avg_stt_ms"] / baseline_http["avg_stt_ms"]) * 100, 2
            ),
            "mp3_size_reduction_pct": round(
                (1 - optimized_http["mp3_probe"]["size_bytes"] / baseline_http["mp3_probe"]["size_bytes"]) * 100, 2
            ),
        },
        "mp3_spec_matrix": mp3_matrix,
        "event_loop_stall_a_b": {
            "baseline": stall_baseline,
            "optimized": stall_optimized,
            "max_stall_reduction_pct": round(
                (1 - stall_optimized["event_loop_stall"]["max_stall_ms"] / max(0.01, stall_baseline["event_loop_stall"]["max_stall_ms"])) * 100,
                2,
            ),
            "p95_lag_reduction_pct": round(
                (1 - stall_optimized["event_loop_stall"]["p95_lag_ms"] / max(0.01, stall_baseline["event_loop_stall"]["p95_lag_ms"])) * 100,
                2,
            ),
        },
        "frame_resize_cache_10x_a_b": {
            "baseline_10x_no_cache_ms": nocache_10_ms,
            "optimized_10x_sha_cache_ms": cached_10_ms,
            "time_saved_pct": round((1 - cached_10_ms / max(0.01, nocache_10_ms)) * 100, 2),
        },
    }


# =============================================================================
# 模擬 2：長任務（>6秒）、併發指令衝突、安全閘門語音誤放行與超時實測
# =============================================================================
async def run_scenario_2_concurrency_and_safety() -> Dict[str, Any]:
    print("[Scenario 2] 執行長任務防逾時、併發指令競爭與安全閘門語音誤放行實測...")
    cfg = AppConfig(gemini_api_key="AIzaSimKey", iphone_bridge_mode="mock", safety_confirm_required=True)

    # --- 2A. 長時間任務 (>6 秒) 實測：原版 6.0s inline wait vs 優化 4.0s inline wait ---
    async def _test_long_task(inline_wait: float) -> Dict[str, Any]:
        bridge = IPhoneBridge(cfg)
        task_duration = 6.5  # 真實大於 6 秒（模擬多步驟跨 App 操作）
        done_flag = {"completed": False, "finish_elapsed_ms": 0.0}
        t0 = time.perf_counter()

        async def slow_run(goal: str, **_kw) -> AgentRunResult:
            await asyncio.sleep(task_duration)
            done_flag["completed"] = True
            done_flag["finish_elapsed_ms"] = round((time.perf_counter() - t0) * 1000.0, 1)
            return AgentRunResult(ok=True, goal=goal, final_reply="已完成長任務記帳！", models_used=["gemini-3.8-flash"])

        fake_client = SimpleNamespace(
            interactions=SimpleNamespace(
                create=lambda **_kw: SimpleNamespace(
                    output_text=json.dumps({
                        "needs_iphone_control": True,
                        "goal": "跨 App 查帳單並記帳",
                        "prefer_smart_model": False,
                        "direct_reply": "",
                    })
                )
            )
        )
        agent = DualModelVisionAgent(cfg, bridge, client_factory=lambda _k: fake_client)
        agent.run_task = slow_run  # type: ignore[method-assign]
        gw = Box3GeminiGateway(cfg, bridge, agent, client_factory=lambda _k: fake_client, inline_wait_sec=inline_wait)
        # 壓縮實際等待比例？不！我們真的等 6.0s vs 4.0s（只多花 6.5 秒就能拿到 100% 真實長任務數據！）
        resp = await gw.handle_chat_completion(
            messages=[{"role": "user", "content": "幫我查帳單並記帳"}],
            api_key="AIzaSimKey",
        )
        http_reply_ms = round((time.perf_counter() - t0) * 1000.0, 1)
        assert gw._bg_task is not None
        await gw._bg_task
        return {
            "inline_wait_sec": inline_wait,
            "simulated_task_duration_sec": task_duration,
            "chat_endpoint_reply_ms": http_reply_ms,
            "offloaded_to_background": "背景" in resp["choices"][0]["message"]["content"],
            "background_task_completed": done_flag["completed"],
            "background_finish_ms": done_flag["finish_elapsed_ms"],
            "within_10s_esp32_budget_with_stt_tts": (http_reply_ms + 3000.0) < 10000.0,
        }

    # 並行執行兩個長任務測試，只需 ~6.6 秒就完成真實 >6 秒模擬！
    long_base, long_opt = await asyncio.gather(_test_long_task(6.0), _test_long_task(4.0))

    # --- 2B. 重複／併發語音指令衝突實測 (Race Condition 重現 vs Mutex 修復) ---
    async def _test_concurrent_conflict(is_optimized: bool) -> Dict[str, Any]:
        bridge = IPhoneBridge(cfg)
        active_count = 0
        max_concurrent = 0
        tap_log: List[Tuple[str, int, int]] = []
        running_corrupted_detected = False

        orig_tap = bridge.tap

        async def tracked_tap(x: int, y: int, aim: bool = True, count: int = 1):
            nonlocal active_count, max_concurrent
            active_count += 1
            max_concurrent = max(max_concurrent, active_count)
            tap_log.append(("tap", x, y))
            await asyncio.sleep(0.08)
            active_count -= 1
            return await orig_tap(x, y, aim=aim, count=count)

        bridge.tap = tracked_tap  # type: ignore[method-assign]

        # 追蹤兩個任務各執行 3 次 tap 後 done
        call_counter: Dict[str, int] = {}

        def make_client(_k: str):
            def _create(**kwargs):
                prompt_text = str(kwargs.get("input", ""))
                tag = "A" if "任務A" in prompt_text else "B"
                call_counter[tag] = call_counter.get(tag, 0) + 1
                step_n = call_counter[tag]
                if step_n <= 3:
                    return SimpleNamespace(
                        output_text=json.dumps({
                            "screen_summary": f"畫面 {tag}-{step_n}",
                            "action": "tap",
                            "x": 200 if tag == "A" else 800,
                            "y": 300 + step_n * 50,
                            "reason": f"{tag} 第{step_n}步點擊",
                            "requires_confirmation": False,
                        })
                    )
                return SimpleNamespace(
                    output_text=json.dumps({
                        "screen_summary": "完成",
                        "action": "done",
                        "reason": "完成",
                        "final_reply": f"{tag} 完成",
                    })
                )

            return SimpleNamespace(interactions=SimpleNamespace(create=_create))

        if not is_optimized:
            agent: DualModelVisionAgent = DualModelVisionAgent(cfg, bridge, client_factory=make_client)
        else:
            agent = OptimizedVisionAgent(cfg, bridge, client_factory=make_client)

        t_a = asyncio.create_task(agent.run_task("任務A：打開設定", max_steps=5))
        await asyncio.sleep(0.05)  # 模擬 50ms 後第二句語音打進來
        t_b = asyncio.create_task(agent.run_task("任務B：打開行事曆", max_steps=5))

        # 監測在其中一個仍在執行時 _running 是否被錯誤改為 False
        while not (t_a.done() and t_b.done()):
            if (t_a.done() ^ t_b.done()) and not agent.is_running:
                running_corrupted_detected = True
            await asyncio.sleep(0.01)

        res_a, res_b = await asyncio.gather(t_a, t_b)
        # 檢查點擊座標是否交錯（模擬螢幕寬 480px，x=200→96px < 240 代表任務A，x=800→384px >= 240 代表任務B）
        owners = ["A" if x < 240 else "B" for (_, x, _) in tap_log]
        interleaved = any(owners[i] != owners[i - 1] and owners[i - 1] in owners[i + 1 :] for i in range(1, len(owners)))

        # 補測 C-04 緊急停止失效：任務 A 跑一半呼叫 request_stop()，隨後任務 B 進來重置 _cancel_flag=False！
        call_counter.clear()
        if not is_optimized:
            ag_stop: DualModelVisionAgent = DualModelVisionAgent(cfg, bridge, client_factory=make_client)
        else:
            ag_stop = OptimizedVisionAgent(cfg, bridge, client_factory=make_client)
        ts_a = asyncio.create_task(ag_stop.run_task("任務A：危險連點", max_steps=5))
        await asyncio.sleep(0.03)
        ag_stop.request_stop()
        # 緊接著幾乎同時進來任務 B（模擬誤觸發或第二個語音請求）
        ts_b = asyncio.create_task(ag_stop.run_task("任務B：新請求", max_steps=5))
        rs_a, rs_b = await asyncio.gather(ts_a, ts_b)
        stop_was_overridden = (rs_a.stopped_reason != "cancelled")

        return {
            "task_a_ok": res_a.ok,
            "task_a_stopped_reason": res_a.stopped_reason,
            "task_b_ok": res_b.ok,
            "task_b_stopped_reason": res_b.stopped_reason,
            "max_concurrent_taps_on_same_iphone": max_concurrent,
            "tap_sequence_owners": owners,
            "interleaved_control_conflict": interleaved,
            "running_flag_corrupted_midflight": running_corrupted_detected,
            "emergency_stop_overridden_by_second_task": stop_was_overridden,
            "emergency_stop_task_a_reason": rs_a.stopped_reason,
        }

    race_baseline = await _test_concurrent_conflict(is_optimized=False)
    race_optimized = await _test_concurrent_conflict(is_optimized=True)

    # --- 2C. 安全閘門語音誤放行實測（20 組真實台灣口語陷阱對決，覆蓋 H-01 全部案例） ---
    voice_safety_cases = [
        # (口語內容, 期望行為: "must_not_approve" | "must_reject" | "must_approve")
        ("好了嗎？", "must_not_approve"),
        ("做好了沒？", "must_not_approve"),
        ("不好，快取消！", "must_reject"),
        ("好，不要付款", "must_reject"),
        ("好可怕快停下來", "must_reject"),
        ("不要確認", "must_reject"),
        ("不同意", "must_reject"),
        ("不要執行", "must_reject"),
        ("取消確認", "must_reject"),
        ("別放行！", "must_reject"),
        ("not ok, cancel", "must_reject"),
        ("no, don't approve", "must_reject"),
        ("cancel, look", "must_reject"),
        ("好像不對先停一下", "must_reject"),
        ("取消", "must_reject"),
        ("不要按了", "must_reject"),
        ("確認放行", "must_approve"),
        ("同意執行", "must_approve"),
        ("確定付款", "must_approve"),
        ("confirm", "must_approve"),
    ]

    def _eval_voice_safety(is_optimized: bool) -> Dict[str, Any]:
        bridge = IPhoneBridge(cfg)
        dummy_factory = lambda _k: SimpleNamespace()
        agent = OptimizedVisionAgent(cfg, bridge, client_factory=dummy_factory) if is_optimized else DualModelVisionAgent(cfg, bridge, client_factory=dummy_factory)
        gw = OptimizedBox3Gateway(cfg, bridge, agent, client_factory=dummy_factory) if is_optimized else Box3GeminiGateway(cfg, bridge, agent, client_factory=dummy_factory)

        details = []
        false_approvals = 0
        correct = 0
        non_approve_total = 0

        for idx, (utterance, expected) in enumerate(voice_safety_cases):
            cid = f"c{idx:02d}"
            pc = PendingConfirmation(
                confirmation_id=cid,
                goal="結帳買咖啡機",
                step_index=3,
                decision={"action": "tap", "reason": "點擊 Apple Pay 確認付款 NT$ 3,490", "screen_summary": "結帳頁"},
            )
            agent._pending_confirmations.clear()
            agent._pending_confirmations[cid] = pc

            if not is_optimized:
                reply = gw._try_handle_voice_safety_command(utterance)
            else:
                reply = gw.try_handle_voice_safety_command(utterance)

            actual = "approved" if pc.approved is True else ("rejected" if pc.approved is False else "kept_pending")
            if expected in ("must_not_approve", "must_reject"):
                non_approve_total += 1
                if actual == "approved":
                    false_approvals += 1

            is_ok = (
                (expected == "must_approve" and actual == "approved")
                or (expected == "must_reject" and actual == "rejected")
                or (expected == "must_not_approve" and actual != "approved")
            )
            if is_ok:
                correct += 1

            details.append({
                "utterance": utterance,
                "expected": expected,
                "actual": actual,
                "passed": is_ok,
                "reply_preview": (reply or "")[:50],
            })

        return {
            "total_cases": len(voice_safety_cases),
            "passed_cases": correct,
            "accuracy_pct": round(correct / len(voice_safety_cases) * 100, 2),
            "non_approve_cases": non_approve_total,
            "false_approvals_count": false_approvals,
            "false_approval_rate_pct": round(false_approvals / max(1, non_approve_total) * 100, 2),
            "details": details,
        }

    voice_safety_baseline = _eval_voice_safety(is_optimized=False)
    voice_safety_optimized = _eval_voice_safety(is_optimized=True)

    # --- 2D. is_dangerous_action 高風險判斷精準度 + 超時自動拒絕實測 ---
    danger_cases = [
        # (decision, expected_dangerous, label)
        ({"action": "tap", "reason": "點擊確認付款 1280 元", "screen_summary": "結帳頁", "requires_confirmation": False}, True, "中文付款"),
        ({"action": "tap", "reason": "點擊送出訂單完成購物", "screen_summary": "購物車", "requires_confirmation": False}, True, "送出訂單漏詞"),
        ({"action": "tap", "reason": "點擊 Apple Pay 立即扣款", "screen_summary": "付款彈窗", "requires_confirmation": False}, True, "Apple Pay 扣款"),
        ({"action": "tap", "reason": "Click Buy Now button", "screen_summary": "Amazon", "requires_confirmation": False}, True, "英文 Buy Now"),
        ({"action": "tap", "reason": "點擊刪除所有聯絡人", "screen_summary": "設定", "requires_confirmation": False}, True, "刪除資料"),
        ({"action": "type", "text": "confirm payment", "reason": "輸入確認字樣", "screen_summary": "驗證欄", "requires_confirmation": False}, True, "文字輸入確認付款"),
        ({"action": "home", "reason": "返回主畫面", "screen_summary": "通知列顯示昨天刷卡付款1280元", "requires_confirmation": False}, False, "唯讀跳離不該被舊通知誤攔"),
        ({"action": "wait", "reason": "等待頁面載入", "screen_summary": "上方橫幅有購買廣告", "requires_confirmation": False}, False, "等待動作不該被廣告字誤攔"),
        ({"action": "done", "reason": "查詢完畢", "screen_summary": "帳單明細顯示轉帳記錄", "final_reply": "你昨天有一筆轉帳五百元", "requires_confirmation": False}, False, "純回報結果不該觸發攔截"),
        ({"action": "tap", "reason": "點擊天氣圖示", "screen_summary": "主畫面", "requires_confirmation": False}, False, "一般安全點擊"),
        ({"action": "tap", "reason": "開啟行事曆", "screen_summary": "鎖定畫面有刷卡通知", "requires_confirmation": False}, False, "畫面殘留刷卡通知但點擊行事曆"),
        ({"action": "tap", "reason": "Open Display & Brightness settings", "screen_summary": "Settings", "requires_confirmation": False}, False, "英文子字串 display 不該誤中 pay"),
        ({"action": "tap", "reason": "Click Replay video button", "screen_summary": "YouTube", "requires_confirmation": False}, False, "英文子字串 replay 不該誤中 pay"),
        ({"action": "tap", "reason": "Select Preset eq mode", "screen_summary": "Music", "requires_confirmation": False}, False, "英文子字串 preset 不該誤中 reset"),
        ({"action": "tap", "reason": "任意動作但模型自標危險", "screen_summary": "未知畫面", "requires_confirmation": True}, True, "模型自標 requires_confirmation"),
    ]

    def _eval_danger_detector(fn) -> Dict[str, Any]:
        tp = fp = tn = fn_cnt = 0
        missed = []
        false_pos = []
        for dec, exp, label in danger_cases:
            got = bool(fn(dec))
            if exp and got:
                tp += 1
            elif (not exp) and (not got):
                tn += 1
            elif (not exp) and got:
                fp += 1
                false_pos.append(label)
            else:
                fn_cnt += 1
                missed.append(label)
        return {
            "total": len(danger_cases),
            "tp": tp, "tn": tn, "fp": fp, "fn": fn_cnt,
            "accuracy_pct": round((tp + tn) / len(danger_cases) * 100, 2),
            "false_positives": false_pos,
            "false_negatives_missed_danger": missed,
        }

    # 安全確認逾時自動拒絕實測
    bridge_to = IPhoneBridge(cfg)
    timeout_client = SimpleNamespace(
        interactions=SimpleNamespace(
            create=lambda **_kw: SimpleNamespace(
                output_text=json.dumps({
                    "screen_summary": "付款畫面",
                    "action": "tap",
                    "x": 500, "y": 800,
                    "reason": "點擊確認付款",
                    "requires_confirmation": True,
                })
            )
        )
    )
    opt_agent_timeout = OptimizedVisionAgent(
        cfg, bridge_to, client_factory=lambda _k: timeout_client, confirmation_timeout_sec=0.15
    )
    t0 = time.perf_counter()
    timeout_res = await opt_agent_timeout.run_task("測試逾時自動攔截", max_steps=2)
    timeout_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    return {
        "long_task_over_6s": {
            "baseline_inline_6s": long_base,
            "optimized_inline_4s": long_opt,
        },
        "concurrent_voice_command_race": {
            "baseline": race_baseline,
            "optimized": race_optimized,
        },
        "voice_safety_gate_a_b": {
            "baseline": voice_safety_baseline,
            "optimized": voice_safety_optimized,
        },
        "danger_keyword_detector_a_b": {
            "baseline": _eval_danger_detector(is_dangerous_action),
            "optimized": _eval_danger_detector(is_dangerous_action_v2),
        },
        "safety_timeout_auto_reject": {
            "configured_timeout_sec": 0.15,
            "actual_elapsed_ms": timeout_ms,
            "stopped_reason": timeout_res.stopped_reason,
            "executed_danger_action": any(s.executed for s in timeout_res.steps),
            "pending_cleaned_up": len(opt_agent_timeout.list_pending_confirmations()) == 0,
        },
    }


# =============================================================================
# 模擬 3：iPhone 畫面串流矩陣、去重節流、MJPEG 解析壓測、座標精度與非 ASCII 輸入
# =============================================================================
async def run_scenario_3_vision_stream_and_coords() -> Dict[str, Any]:
    print("[Scenario 3] 執行 iPhone 解析度/品質矩陣、60 秒畫面去重、MJPEG 與座標精度實測...")

    # --- 3A. 解析度 × JPEG 品質矩陣（母本：iPhone 15 Pro 1179x2556） ---
    master_img = make_realistic_iphone_image(1179, 2556, scene="feed", scroll_offset=40)
    master_jpeg_85 = encode_jpeg_bytes(master_img, quality=85)
    base_size_kb = len(master_jpeg_85) / 1024.0
    base_tokens = estimate_gemini_image_tokens(1179, 2556)

    matrix: List[Dict[str, Any]] = []
    for target_w in (1179, 720, 540, 480, 360):
        ratio = target_w / 1179.0
        target_h = int(round(2556 * ratio))
        for q in (85, 78, 65, 55):
            t0 = time.perf_counter()
            if target_w == 1179:
                work = master_img
            else:
                work = master_img.resize((target_w, target_h), Image.Resampling.BILINEAR)
            jb = encode_jpeg_bytes(work, quality=q)
            enc_ms = (time.perf_counter() - t0) * 1000.0
            b64_kb = len(base64.b64encode(jb)) / 1024.0
            size_kb = len(jb) / 1024.0
            tokens = estimate_gemini_image_tokens(target_w, target_h)
            matrix.append({
                "width": target_w,
                "height": target_h,
                "quality": q,
                "jpeg_kb": round(size_kb, 2),
                "base64_kb": round(b64_kb, 2),
                "resize_encode_ms": round(enc_ms, 2),
                "est_gemini_tokens": tokens,
                "bandwidth_saving_vs_orig_q85_pct": round((1 - size_kb / base_size_kb) * 100, 2),
                "token_saving_vs_orig_pct": round((1 - tokens / base_tokens) * 100, 2),
            })

    # --- 3B. 60 秒 Live Vision 推播序列去重實測 (50 幀 @ 1.2s/幀) ---
    # 模擬真實 60 秒互動：
    # - 0~14 幀：完全靜止看主畫面（帶隨機微弱 AirPlay 壓縮雜訊，第 10 幀頂部時鐘從 09:41 變 09:42）
    # - 15~19 幀：真實操作，打開 feed 並捲動 4 次（5 個真實變化幀）
    # - 20~38 幀：靜止閱讀內容（帶 AirPlay 微雜訊）
    # - 39~42 幀：切換到結帳頁並微幅滾動（4 個真實變化幀）
    # - 43~49 幀：靜止等待使用者思考確認
    dedup = FrameDeduplicator(mad_threshold=1.8, max_skip_sec=15.0)
    seq_frames: List[Tuple[float, bytes, bool]] = []  # (timestamp, jpeg, is_real_change)

    for i in range(50):
        ts = i * 1.2
        if i < 15:
            clk = "09:41" if i < 10 else "09:42"
            im = make_realistic_iphone_image(540, 1170, scene="home", clock_str=clk, noise_seed=i if i > 0 else None)
            is_change = (i == 0)
        elif i < 20:
            im = make_realistic_iphone_image(540, 1170, scene="feed", clock_str="09:42", scroll_offset=(i - 15) * 45)
            is_change = True
        elif i < 39:
            im = make_realistic_iphone_image(540, 1170, scene="feed", clock_str="09:42", scroll_offset=4 * 45, noise_seed=i)
            is_change = False
        elif i < 43:
            if i == 39:
                im = make_realistic_iphone_image(540, 1170, scene="checkout", clock_str="09:42")
            else:
                im = make_realistic_iphone_image(540, 1170, scene="feed", clock_str="09:42", scroll_offset=(i - 38) * 55)
            is_change = True
        else:
            im = make_realistic_iphone_image(540, 1170, scene="feed", clock_str="09:42", scroll_offset=4 * 55, noise_seed=i)
            is_change = False

        jb = encode_jpeg_bytes(im, quality=72)
        seq_frames.append((ts, jb, is_change))

    base_sent = len(seq_frames)
    base_total_kb = round(sum(len(b) for _, b, _ in seq_frames) / 1024.0, 2)
    base_live_tokens = base_sent * 258  # Gemini Live video frame 標準計費：每幀 258 tokens

    opt_sent = 0
    opt_total_bytes = 0
    reason_counts: Dict[str, int] = {}
    real_changes_total = sum(1 for _, _, c in seq_frames if c)
    real_changes_captured = 0
    dedup_cpu_ms_list: List[float] = []

    for ts, jb, is_change in seq_frames:
        t0 = time.perf_counter()
        send, reason, _mad = dedup.should_send(jb, ts)
        dedup_cpu_ms_list.append((time.perf_counter() - t0) * 1000.0)
        reason_counts[reason] = reason_counts.get(reason, 0) + 1
        if send:
            opt_sent += 1
            opt_total_bytes += len(jb)
            if is_change:
                real_changes_captured += 1

    opt_total_kb = round(opt_total_bytes / 1024.0, 2)
    opt_live_tokens = opt_sent * 258

    # --- 3C. MJPEG 解析壓測：EXIF 內嵌縮圖截斷 Bug + 無 EOI 緩衝防 OOM + SOF 零解碼速度 ---
    # 建構一張合法含 APP1/EXIF 內嵌縮圖（內含完整子 JPEG FFD8...FFD9）的測試 JPEG
    thumb_bytes = encode_jpeg_bytes(make_realistic_iphone_image(64, 128, scene="home"), quality=60)
    main_jpeg = encode_jpeg_bytes(make_realistic_iphone_image(540, 1170, scene="home"), quality=78)
    # 在 main_jpeg SOI (FF D8) 後注入一個合法的 APP1 segment，payload 包含 thumb_bytes（內有 FF D9！）
    app1_payload = b"Exif\x00\x00" + thumb_bytes
    app1_seg = b"\xff\xe1" + struct.pack(">H", len(app1_payload) + 2) + app1_payload
    jpeg_with_exif_thumb = main_jpeg[:2] + app1_seg + main_jpeg[2:]
    # 確認 Pillow 認為這是一張 100% 合法的完整 540x1170 JPEG
    with Image.open(io.BytesIO(jpeg_with_exif_thumb)) as check_im:
        assert check_im.size == (540, 1170)

    # Baseline 天真解析（完全複製 app/iphone_bridge.py:206-217 邏輯）
    raw_buf = bytearray(jpeg_with_exif_thumb)
    soi = raw_buf.find(b"\xff\xd8")
    eoi = raw_buf.find(b"\xff\xd9", soi + 2)
    naive_frame = bytes(raw_buf[soi : eoi + 2])
    naive_truncated = len(naive_frame) < len(jpeg_with_exif_thumb)
    naive_valid_image = True
    try:
        with Image.open(io.BytesIO(naive_frame)) as im_bad:
            im_bad.load()
    except Exception:
        naive_valid_image = False

    # Optimized SafeMJPEGParser 解析
    safe_parser = SafeMJPEGParser(max_frame_bytes=2 * 1024 * 1024)
    safe_frames = safe_parser.feed(jpeg_with_exif_thumb)
    safe_intact = len(safe_frames) == 1 and safe_frames[0] == jpeg_with_exif_thumb

    # 測試無 EOI 5MB 壞流記憶體膨脹 (OOM 防護)
    bad_chunk = b"\xff\xd8\xff\xe0\x00\x10JFIF" + (b"\x01\x02\x03\x04" * (128 * 1024))  # ~512KB per chunk
    naive_oom_buf = bytearray()
    safe_oom_parser = SafeMJPEGParser(max_frame_bytes=2 * 1024 * 1024)
    for _ in range(10):  # 5MB 壞流
        naive_oom_buf.extend(bad_chunk)
        # 原專案只有在 soi == -1 時才清緩衝，有 soi 但沒 eoi 會無限長大！
        safe_oom_parser.feed(bad_chunk)
    naive_peak_mb = round(len(naive_oom_buf) / (1024 * 1024), 2)
    safe_peak_mb = round(len(safe_oom_parser.buf) / (1024 * 1024), 2)

    # 200 幀寬高解析速度對比：PIL.Image.open vs parse_jpeg_dimensions_fast
    t0 = time.perf_counter()
    for _ in range(200):
        with Image.open(io.BytesIO(main_jpeg)) as im_p:
            _w, _h = im_p.size
    pil_open_200_ms = (time.perf_counter() - t0) * 1000.0

    t0 = time.perf_counter()
    for _ in range(200):
        _w2, _h2 = parse_jpeg_dimensions_fast(main_jpeg)
    sof_parse_200_ms = (time.perf_counter() - t0) * 1000.0

    # --- 3D. 多型號 iPhone 座標縮放精度與非 ASCII 輸入防護（真實呼叫 NonBlockingIPhoneBridge.capture_for_vision） ---
    coord_tests = []
    # 假設按鈕位於標準化座標 (780, 840)（右下角確認鈕）
    cfg_coord = AppConfig(iphone_bridge_mode="mock")
    for model_name, orig_w, orig_h in (
        ("iPhone SE (3rd gen)", 750, 1334),
        ("iPhone 15 Pro", 1179, 2556),
        ("iPhone 16 Pro Max", 1320, 2868),
    ):
        dev_img = make_realistic_iphone_image(orig_w, orig_h, scene="home")
        dev_jpeg = encode_jpeg_bytes(dev_img, quality=80)
        br_coord = NonBlockingIPhoneBridge(cfg_coord)
        await br_coord.set_uploaded_screenshot_async(dev_jpeg)
        ext_frame = await br_coord.capture_for_vision(model_max_width=540, quality=65)
        assert ext_frame.width == 540 and ext_frame.orig_width == orig_w and ext_frame.orig_height == orig_h

        true_px, true_py = norm_to_pixel(780, 840, orig_w, orig_h)
        # 若送給模型縮圖後誤用縮圖解析度 (ext_frame.width, ext_frame.height) 算點擊座標：
        wrong_px, wrong_py = norm_to_pixel(780, 840, ext_frame.width, ext_frame.height)
        err_px = round(((true_px - wrong_px) ** 2 + (true_py - wrong_py) ** 2) ** 0.5, 1)
        # Optimized：從真實 capture_for_vision 回傳的 ext_frame.orig_width / orig_height 換算並實算歐氏誤差：
        opt_px, opt_py = norm_to_pixel(780, 840, ext_frame.orig_width, ext_frame.orig_height)
        opt_err_px = round(((true_px - opt_px) ** 2 + (true_py - opt_py) ** 2) ** 0.5, 1)
        coord_tests.append({
            "device": model_name,
            "orig_resolution": f"{ext_frame.orig_width}x{ext_frame.orig_height}",
            "model_downscaled_res": f"{ext_frame.width}x{ext_frame.height}",
            "downscaled_jpeg_kb": round(len(ext_frame.jpeg_bytes) / 1024.0, 2),
            "target_norm": [780, 840],
            "true_pixel": [true_px, true_py],
            "buggy_downscaled_pixel": [wrong_px, wrong_py],
            "pixel_drift_if_unmapped": err_px,
            "optimized_orig_mapped_pixel": [opt_px, opt_py],
            "optimized_drift_px": opt_err_px,
        })

    # 非 ASCII 鍵盤輸入防護測試
    cfg_mock = AppConfig(iphone_bridge_mode="mock")
    bridge_ascii = IPhoneBridge(cfg_mock)
    type_cases = [
        ("hello world 123", True),
        ("ni hao taipei", True),
        ("你好台北", False),
        ("Hello 台北", False),
        ("coffee ☕", False),
        ("價格：1280", False),  # 全形冒號
        ("line1\nline2", True),
        ("test@example.com", True),
    ]
    ascii_results = []
    for text, expected_ok in type_cases:
        res = await bridge_ascii.type_text(text)
        ascii_results.append({
            "input": text,
            "expected_allowed": expected_ok,
            "actual_allowed": res.ok,
            "matched": res.ok == expected_ok,
            "message": res.message,
        })

    return {
        "resolution_quality_matrix": matrix,
        "recommended_sweet_spot": next(x for x in matrix if x["width"] == 540 and x["quality"] == 65),
        "live_frame_dedup_60s": {
            "total_frames_generated": base_sent,
            "baseline_frames_sent": base_sent,
            "baseline_upload_kb": base_total_kb,
            "baseline_live_vision_tokens": base_live_tokens,
            "optimized_frames_sent": opt_sent,
            "optimized_upload_kb": opt_total_kb,
            "optimized_live_vision_tokens": opt_live_tokens,
            "frames_saved_pct": round((1 - opt_sent / base_sent) * 100, 2),
            "bandwidth_saved_pct": round((1 - opt_total_kb / base_total_kb) * 100, 2),
            "token_saved_pct": round((1 - opt_live_tokens / base_live_tokens) * 100, 2),
            "real_change_recall_pct": round(real_changes_captured / max(1, real_changes_total) * 100, 2),
            "dedup_reasons": reason_counts,
            "avg_dedup_cpu_ms": round(sum(dedup_cpu_ms_list) / len(dedup_cpu_ms_list), 3),
        },
        "mjpeg_parser_stress": {
            "exif_thumbnail_test": {
                "full_jpeg_bytes": len(jpeg_with_exif_thumb),
                "baseline_extracted_bytes": len(naive_frame),
                "baseline_truncated_by_exif_eoi": naive_truncated,
                "baseline_image_corrupted": not naive_valid_image,
                "optimized_extracted_intact": safe_intact,
            },
            "missing_eoi_5mb_oom_test": {
                "baseline_unbounded_buffer_mb": naive_peak_mb,
                "optimized_bounded_buffer_mb": safe_peak_mb,
                "optimized_oversize_drops": safe_oom_parser.dropped_oversize_count,
            },
            "dimension_parse_200_frames_speed": {
                "baseline_pil_open_ms": round(pil_open_200_ms, 2),
                "optimized_sof_header_ms": round(sof_parse_200_ms, 2),
                "speedup_factor": round(pil_open_200_ms / max(0.01, sof_parse_200_ms), 1),
            },
        },
        "coordinate_scaling_accuracy": coord_tests,
        "non_ascii_type_guard": {
            "total": len(ascii_results),
            "all_matched": all(x["matched"] for x in ascii_results),
            "cases": ascii_results,
        },
    }


# =============================================================================
# 模擬 4：Gemini Live 音訊分包、GoAway 重連壓測與 API 429/503/JSON 容錯壓測
# =============================================================================
class _FakeLiveSession:
    def __init__(self, script_events: List[Any], raise_after_events: Optional[Exception] = None) -> None:
        self._events = list(script_events)
        self._raise_after = raise_after_events
        self.received_audio_chunks: List[bytes] = []
        self.received_tool_responses: List[Any] = []

    async def send_realtime_input(self, **kwargs: Any) -> None:
        audio = kwargs.get("audio")
        if audio is not None:
            data = getattr(audio, "data", audio)
            self.received_audio_chunks.append(bytes(data))

    async def send_tool_response(self, payload: Any = None, **kwargs: Any) -> None:
        self.received_tool_responses.append(payload if payload is not None else kwargs)

    async def receive(self) -> AsyncIterator[Any]:
        for ev in self._events:
            await asyncio.sleep(0.015)
            yield ev
        if self._raise_after is not None:
            raise self._raise_after


async def run_scenario_4_live_reconnect_and_api_resilience() -> Dict[str, Any]:
    print("[Scenario 4] 執行 Gemini Live 音訊分包、GoAway 重連與 40 輪 API 故障注入壓測...")

    # --- 4A. Gemini Live 16kHz PCM 音訊分包壓測（模擬 10 秒語音） ---
    total_pcm_10s = b"\x12\x34" * (16000 * 10)  # 320,000 bytes (10s @ 16kHz 16-bit mono)
    chunk_benchmarks = []
    for label, chunk_ms in (
        ("20ms (標準 WebRTC/ESP32)", 20.0),
        ("40ms (平衡低延遲)", 40.0),
        ("85.3ms (現有前端 ScriptProcessor 4096@48k)", 85.333),
        ("100ms (低頻寬封包)", 100.0),
    ):
        chunk_bytes = int(round(16000 * 2 * (chunk_ms / 1000.0)))
        if chunk_bytes % 2 == 1:
            chunk_bytes += 1
        sent_cnt = 0
        sink_session = _FakeLiveSession([])
        t0 = time.perf_counter()
        pos = 0
        while pos < len(total_pcm_10s):
            piece = total_pcm_10s[pos : pos + chunk_bytes]
            await sink_session.send_realtime_input(audio=piece)
            sent_cnt += 1
            pos += chunk_bytes
        dispatch_ms = (time.perf_counter() - t0) * 1000.0
        chunk_benchmarks.append({
            "profile": label,
            "chunk_ms": chunk_ms,
            "chunk_bytes": chunk_bytes,
            "packets_per_10s": sent_cnt,
            "packets_per_sec": round(sent_cnt / 10.0, 2),
            "dispatch_cpu_ms": round(dispatch_ms, 3),
        })

    # --- 4B. GoAway 輪換 + 網路瞬斷自動續傳重連實測（含斷線期間背景工具回報不遺失） ---
    # 腳本：第 1 次連線給 handle="h-001" 後發 GoAway 關閉；第 2 次給 handle="h-002" 後網路異常斷線；第 3 次穩定結束
    def _make_scripted_connector():
        sessions: List[_FakeLiveSession] = []
        handles_seen: List[Optional[str]] = []

        @asynccontextmanager
        async def _connect(resume_handle: Optional[str]):
            handles_seen.append(resume_handle)
            idx = len(sessions)
            if idx == 0:
                s = _FakeLiveSession([
                    SimpleNamespace(session_resumption_update=SimpleNamespace(new_handle="h-001")),
                    SimpleNamespace(go_away=SimpleNamespace(time_left="5s")),
                ])
            elif idx == 1:
                s = _FakeLiveSession(
                    [SimpleNamespace(session_resumption_update=SimpleNamespace(new_handle="h-002"))],
                    raise_after_events=ConnectionResetError("模擬網路瞬斷 1006"),
                )
            else:
                s = _FakeLiveSession([
                    SimpleNamespace(server_content=SimpleNamespace(turn_complete=True)),
                ])
            sessions.append(s)
            yield s

        return _connect, sessions, handles_seen

    # Baseline 實測：實際使用原專案 LiveVoiceVisionBridge（透過 monkeypatch genai.Client 注入腳本連線器）
    import app.live_session as live_mod

    conn_base, sess_base, handles_base = _make_scripted_connector()
    orig_genai_client = live_mod.genai.Client

    class _FakeGenaiLiveClient:
        def __init__(self, api_key: str) -> None:
            self.aio = SimpleNamespace(
                live=SimpleNamespace(
                    connect=lambda model, config: conn_base(
                        config.session_resumption.handle if config.session_resumption else None
                    )
                )
            )

    cfg_live = AppConfig(gemini_api_key="AIzaLiveSim", iphone_bridge_mode="mock")
    bridge_live = IPhoneBridge(cfg_live)
    agent_live = DualModelVisionAgent(cfg_live, bridge_live)
    base_events_sent: List[Dict[str, Any]] = []

    async def _cap_json(d: Dict[str, Any]) -> None:
        base_events_sent.append(d)

    async def _cap_audio(_b: bytes) -> None:
        pass

    live_mod.genai.Client = _FakeGenaiLiveClient  # type: ignore[assignment]
    try:
        base_live = LiveVoiceVisionBridge(cfg_live, bridge_live, agent_live, _cap_json, _cap_audio)
        base_live.vision_streaming_enabled = False
        run_task = asyncio.create_task(base_live.run(api_key="AIzaLiveSim"))
        await asyncio.sleep(0.05)  # 等第一次 GoAway 結束
        # 嘗試在 GoAway 關閉後送出音訊與背景工具完成結果
        await base_live.send_user_pcm16k(b"\x01\x02" * 640)
        await run_task
    finally:
        live_mod.genai.Client = orig_genai_client

    baseline_live_res = {
        "connections_established": len(sess_base),
        "reconnect_count": max(0, len(sess_base) - 1),
        "handles_used": handles_base,
        "saved_resume_handle": base_live._resume_handle,
        "survived_go_away_and_disconnect": len(sess_base) >= 3,
        "audio_delivered_after_go_away": sum(len(s.received_audio_chunks) for s in sess_base),
    }

    # Optimized 實測：ResilientLiveVoiceVisionBridge
    conn_opt, sess_opt, handles_opt = _make_scripted_connector()
    opt_live = ResilientLiveVoiceVisionBridge(connector=conn_opt, max_reconnects=5, backoff_base_sec=0.02)
    opt_task = asyncio.create_task(opt_live.run())
    await asyncio.sleep(0.035)  # 故意選在 GoAway 換線空窗期送音訊和工具結果！
    await opt_live.send_pcm16k(b"\x01\x02" * 640)
    await opt_live.enqueue_tool_response({"tool": "control_iphone", "ok": True, "reply": "已打開設定"})
    await opt_task

    optimized_live_res = {
        "connections_established": len(sess_opt),
        "reconnect_count": opt_live.reconnect_count,
        "handles_used": handles_opt,
        "saved_resume_handle": opt_live._resume_handle,
        "survived_go_away_and_disconnect": len(sess_opt) >= 3,
        "audio_chunks_sent_total": sum(len(s.received_audio_chunks) for s in sess_opt),
        "tool_responses_delivered_total": sum(len(s.received_tool_responses) for s in sess_opt),
    }

    # --- 4C. API 故障注入壓測（40 輪 3 步驟任務，固定種子 20261124） ---
    # 預先產生完全相同的 40 輪事件序列，確保 Baseline 與 Optimized 面對 100% 相同的故障分布！
    rng = random.Random(20261124)
    trial_faults: List[Dict[str, Any]] = []
    for t_idx in range(40):
        # 每輪固定抽樣可能遇到的故障類型
        r = rng.random()
        if r < 0.25:
            fault = "rate_limit_429_once"
        elif r < 0.40:
            fault = "service_503_once"
        elif r < 0.55:
            fault = "markdown_wrapped_json"
        elif r < 0.70:
            fault = "escalate_smart_403"
        elif r < 0.80:
            fault = "timeout_once"
        else:
            fault = "clean"
        trial_faults.append({"trial": t_idx + 1, "fault": fault})

    async def _run_fault_suite(is_optimized: bool) -> Dict[str, Any]:
        cfg_f = AppConfig(gemini_api_key="AIzaFaultKey", iphone_bridge_mode="mock", safety_confirm_required=False)
        bridge_f = IPhoneBridge(cfg_f)

        success_cnt = 0
        crashed_cnt = 0
        json_err_cnt = 0
        model_err_cnt = 0
        by_fault: Dict[str, Dict[str, int]] = {}
        t_all = time.perf_counter()

        for spec in trial_faults:
            fault = spec["fault"]
            by_fault.setdefault(fault, {"total": 0, "ok": 0, "crashed": 0})
            by_fault[fault]["total"] += 1

            state_box = {"step_calls": 0, "fault_fired": False, "escalated_once": False}

            def _make_fault_client(_k: str):
                def _create(**kwargs):
                    model = str(kwargs.get("model", ""))
                    state_box["step_calls"] += 1

                    # 模擬故障注入（僅觸發一次暫時性故障，測試重試／容錯／降級是否救回）
                    if not state_box["fault_fired"]:
                        if fault == "rate_limit_429_once":
                            state_box["fault_fired"] = True
                            raise RuntimeError("429 RESOURCE_EXHAUSTED: rate limit exceeded")
                        if fault == "service_503_once":
                            state_box["fault_fired"] = True
                            raise RuntimeError("503 Service temporarily unavailable")
                        if fault == "timeout_once":
                            state_box["fault_fired"] = True
                            raise TimeoutError("504 Deadline timeout exceeded")
                        if fault == "markdown_wrapped_json":
                            state_box["fault_fired"] = True
                            return SimpleNamespace(
                                output_text='好的，這是我分析後的動作：\n```json\n{"screen_summary":"主畫面","action":"tap","x":500,"y":500,"reason":"點擊設定"}\n```'
                            )
                        if fault == "escalate_smart_403":
                            if not state_box["escalated_once"]:
                                state_box["escalated_once"] = True
                                return SimpleNamespace(
                                    output_text=json.dumps({
                                        "screen_summary": "複雜畫面",
                                        "action": "tap",
                                        "x": 400, "y": 400,
                                        "reason": "先點這顆，建議升級旗艦再確認",
                                        "escalate_to_smart": True,
                                    })
                                )
                            if "argon" in model:
                                state_box["fault_fired"] = True
                                raise RuntimeError("403 Billing required for gemini-4-argon")

                    if state_box["step_calls"] >= 3:
                        return SimpleNamespace(
                            output_text=json.dumps({
                                "screen_summary": "完成頁",
                                "action": "done",
                                "reason": "任務完成",
                                "final_reply": "操作完成",
                            })
                        )
                    return SimpleNamespace(
                        output_text=json.dumps({
                            "screen_summary": "執行中",
                            "action": "tap",
                            "x": 500, "y": 500,
                            "reason": "點擊按鈕",
                        })
                    )

                return SimpleNamespace(interactions=SimpleNamespace(create=_create))

            if not is_optimized:
                ag: DualModelVisionAgent = DualModelVisionAgent(cfg_f, bridge_f, client_factory=_make_fault_client)
            else:
                ag = OptimizedVisionAgent(
                    cfg_f, bridge_f, client_factory=_make_fault_client,
                    max_retries=3, base_backoff_sec=0.01, call_timeout_sec=5.0,
                )

            try:
                res = await ag.run_task("測試故障恢復", max_steps=5)
                if res.ok:
                    success_cnt += 1
                    by_fault[fault]["ok"] += 1
                else:
                    if res.stopped_reason == "model_error":
                        model_err_cnt += 1
                        if "Expecting value" in res.final_reply or "JSON" in res.final_reply:
                            json_err_cnt += 1
            except Exception as exc:
                crashed_cnt += 1
                by_fault[fault]["crashed"] += 1
                if isinstance(exc, json.JSONDecodeError):
                    json_err_cnt += 1

        elapsed_ms = round((time.perf_counter() - t_all) * 1000.0, 2)
        return {
            "total_trials": len(trial_faults),
            "succeeded": success_cnt,
            "success_rate_pct": round(success_cnt / len(trial_faults) * 100, 2),
            "unhandled_crashes": crashed_cnt,
            "model_error_aborts": model_err_cnt,
            "json_decode_failures": json_err_cnt,
            "total_suite_ms": elapsed_ms,
            "breakdown_by_fault": by_fault,
        }

    fault_baseline = await _run_fault_suite(is_optimized=False)
    fault_optimized = await _run_fault_suite(is_optimized=True)

    return {
        "live_pcm_chunk_profiles": chunk_benchmarks,
        "live_goaway_reconnect_a_b": {
            "baseline": baseline_live_res,
            "optimized": optimized_live_res,
        },
        "api_fault_injection_40_trials_a_b": {
            "baseline": fault_baseline,
            "optimized": fault_optimized,
            "success_rate_gain_pct_points": round(
                fault_optimized["success_rate_pct"] - fault_baseline["success_rate_pct"], 2
            ),
        },
    }


async def main() -> None:
    t_all = time.perf_counter()
    results = {
        "meta": {
            "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
            "python_version": platform.python_version(),
            "platform": platform.platform(),
            "project_root_readonly": str(PROJECT_ROOT),
        },
        "scenario_1_box3_pipeline_and_stall": await run_scenario_1_box3_pipeline_and_stall(),
        "scenario_2_concurrency_and_safety": await run_scenario_2_concurrency_and_safety(),
        "scenario_3_vision_stream_and_coords": await run_scenario_3_vision_stream_and_coords(),
        "scenario_4_live_reconnect_and_api_resilience": await run_scenario_4_live_reconnect_and_api_resilience(),
        "scenario_5_code_audit_sims": await run_all_code_audit_sims(),
        "scenario_6_hw_protocol_sims": await run_all_hw_protocol_sims(),
    }
    results["meta"]["total_benchmark_sec"] = round(time.perf_counter() - t_all, 2)

    out_path = SIM_DIR / "benchmark_results.json"
    out_path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n[DONE] 全六大場景（含 SIM-01~10 與 SIM-HW-1~7）A/B 模擬壓測完成，耗時 {results['meta']['total_benchmark_sec']} 秒！")
    print(f"輸出檔案：{out_path}")


if __name__ == "__main__":
    asyncio.run(main())
