"""ESP32-S3-BOX-3 × Seeed XIAO ESP32S3 × Gemini 三核 iPhone Agent 主中樞伺服器。"""

from __future__ import annotations

import asyncio
import json
import re
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, Form, Header, HTTPException, Request, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse, Response
from pydantic import BaseModel

from app.box3_openai_compat import Box3GeminiGateway
from app.config import AppConfig, get_lan_ip, save_env_values, validate_box3_base_url
from app.gemini_verifier import verify_gemini_api_key
from app.iphone_bridge import IPhoneBridge
from app.live_session import LiveVoiceVisionBridge
from app.vision_agent import DualModelVisionAgent

STATIC_DIR = Path(__file__).resolve().parent / "static"
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


class VerifyKeyRequest(BaseModel):
    api_key: str = ""
    save: bool = True
    run_live_probes: bool = True
    auto_apply_matched: bool = True


class ModeReq(BaseModel):
    mode: str


class WifiJoinReq(BaseModel):
    ssid: str
    password: str = ""


class InspectReq(BaseModel):
    question: str
    use_smart: bool = True


class RunTaskReq(BaseModel):
    goal: str
    prefer_smart: bool = False
    max_steps: Optional[int] = None


class ConfirmReq(BaseModel):
    approved: bool


def _openai_error(status_code: int, message: str, code: str = "invalid_request_error") -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": {"message": message, "type": code, "code": code}},
    )


class HubState:
    def __init__(self, config: Optional[AppConfig] = None) -> None:
        self.config = config or AppConfig.from_env()
        self.bridge = IPhoneBridge(self.config)
        self.agent = DualModelVisionAgent(self.config, self.bridge)
        self.box3_gateway = Box3GeminiGateway(self.config, self.bridge, self.agent)


def create_app(
    config: Optional[AppConfig] = None,
    state: Optional[HubState] = None,
) -> FastAPI:
    hub = state or HubState(config=config)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        if hub.bridge.mode == "live":
            await hub.bridge.start_live_mjpeg_stream()
        try:
            yield
        finally:
            await hub.bridge.stop_live_mjpeg_stream()

    app = FastAPI(
        title="ESP32-S3-BOX-3 × iPhone Agent（Gemini 三核中樞）",
        version="1.0.0",
        lifespan=lifespan,
    )
    app.state.hub = hub

    # 專門保護樂鑫 espressif/esp-box：正規化雙斜線與缺斜線（/v1audio/ -> /v1/audio/）
    @app.middleware("http")
    async def normalize_double_slashes(request: Request, call_next):
        raw_path = request.scope.get("path", "")
        if "//" in raw_path:
            raw_path = re.sub(r"/+", "/", raw_path)
        for prefix in ("audio", "chat", "models"):
            if raw_path.startswith(f"/v1{prefix}"):
                raw_path = f"/v1/{prefix}{raw_path[len(f'/v1{prefix}'):]}"
                break
        request.scope["path"] = raw_path
        return await call_next(request)

    # ---------------- 首頁控制面板 ----------------
    @app.get("/")
    async def index():
        return FileResponse(STATIC_DIR / "index.html")

    # ---------------- 系統狀態與設定 ----------------
    @app.get("/api/status")
    async def api_status():
        lan_ip = get_lan_ip()
        box3_url = f"http://{lan_ip}:{hub.config.hub_port}/v1/"
        device_info = await hub.bridge.get_device_info()
        return {
            "has_api_key": bool(hub.config.gemini_api_key),
            "masked_api_key": hub.config.masked_key(),
            "allow_client_gemini_key": hub.config.allow_client_gemini_key,
            "models": {
                "live": hub.config.gemini_live_model,
                "smart": hub.config.gemini_smart_model,
                "fast": hub.config.gemini_fast_model,
                "stt": hub.config.gemini_stt_model,
                "tts": hub.config.gemini_tts_model,
            },
            "box3_gateway": validate_box3_base_url(box3_url),
            "iphone_bridge": device_info,
            "agent_running": hub.agent.is_running,
            "pending_confirmations": hub.agent.list_pending_confirmations(),
            "safety_confirm_required": hub.config.safety_confirm_required,
        }

    @app.post("/api/verify-key")
    async def api_verify_key(req: VerifyKeyRequest):
        try:
            key = req.api_key.strip() or hub.config.gemini_api_key
            report = await asyncio.to_thread(
                verify_gemini_api_key,
                key,
                hub.config,
                req.run_live_probes,
            )
            if req.save and key and report.key_valid:
                updates: Dict[str, str] = {"GEMINI_API_KEY": key}
                hub.config.gemini_api_key = key
                if req.auto_apply_matched and report.recommended_models:
                    rec = report.recommended_models
                    if rec.get("live", {}).get("matched"):
                        hub.config.gemini_live_model = rec["live"]["matched"]
                        updates["GEMINI_LIVE_MODEL"] = hub.config.gemini_live_model
                    if rec.get("smart", {}).get("matched"):
                        hub.config.gemini_smart_model = rec["smart"]["matched"]
                        updates["GEMINI_SMART_MODEL"] = hub.config.gemini_smart_model
                    if rec.get("fast", {}).get("matched"):
                        hub.config.gemini_fast_model = rec["fast"]["matched"]
                        updates["GEMINI_FAST_MODEL"] = hub.config.gemini_fast_model
                    if rec.get("stt", {}).get("matched"):
                        hub.config.gemini_stt_model = rec["stt"]["matched"]
                        updates["GEMINI_STT_MODEL"] = hub.config.gemini_stt_model
                    if rec.get("tts", {}).get("matched"):
                        hub.config.gemini_tts_model = rec["tts"]["matched"]
                        updates["GEMINI_TTS_MODEL"] = hub.config.gemini_tts_model
                save_env_values(updates)
            return report.to_dict()
        except Exception as exc:
            return JSONResponse(
                status_code=500,
                content={
                    "key_valid": False,
                    "summary": f"驗證過程發生例外：{type(exc).__name__}: {exc}",
                    "warnings": [str(exc)],
                    "probes": [],
                    "recommended_models": {},
                },
            )

    # ---------------- iPhone 實時畫面與硬體控制 ----------------
    @app.get("/api/iphone/frame.jpg")
    async def api_iphone_frame():
        frame = await hub.bridge.capture_screenshot(force_fresh=False)
        return Response(
            content=frame.jpeg_bytes,
            media_type="image/jpeg",
            headers={
                "Cache-Control": "no-store",
                "X-Frame-Source": frame.source,
                "X-Frame-Size": f"{frame.width}x{frame.height}",
            },
        )

    @app.post("/api/iphone/upload-mock")
    async def api_upload_mock_screenshot(file: UploadFile = File(...)):
        raw = await file.read()
        if not raw:
            raise HTTPException(status_code=400, detail="圖片內容是空的")
        if len(raw) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="圖片大小超過 10MB 上限")
        if hasattr(hub.bridge, "set_uploaded_screenshot_async"):
            frame = await hub.bridge.set_uploaded_screenshot_async(raw)
        else:
            frame = await asyncio.to_thread(hub.bridge.set_uploaded_screenshot, raw)
        return {"ok": True, "width": frame.width, "height": frame.height, "source": frame.source}

    @app.delete("/api/iphone/upload-mock")
    async def api_clear_mock_screenshot():
        hub.bridge.clear_uploaded_screenshot()
        return {"ok": True}

    @app.post("/api/iphone/mode")
    async def api_set_mode(req: ModeReq):
        try:
            new_mode = hub.bridge.set_mode(req.mode)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))
        if new_mode == "live":
            await hub.bridge.start_live_mjpeg_stream()
        else:
            await hub.bridge.stop_live_mjpeg_stream()
        return {"ok": True, "mode": new_mode}

    @app.post("/api/iphone/calibrate")
    async def api_calibrate():
        res = await hub.bridge.calibrate()
        return {"ok": res.ok, "message": res.message, "command": res.command}

    @app.post("/api/iphone/wifi")
    async def api_wifi_join(req: WifiJoinReq):
        res = await hub.bridge.join_wifi(req.ssid.strip(), req.password)
        return {"ok": res.ok, "message": res.message}

    # ---------------- Gemini 視覺問答與 iPhone 自動操控 ----------------
    @app.post("/api/agent/inspect")
    async def api_agent_inspect(req: InspectReq):
        try:
            return await hub.agent.inspect_screen_and_answer(
                question=req.question.strip(),
                use_smart=req.use_smart,
            )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc))

    @app.post("/api/agent/run")
    async def api_agent_run(req: RunTaskReq):
        result = await hub.agent.run_task(
            goal=req.goal.strip(),
            prefer_smart=req.prefer_smart,
            max_steps=req.max_steps,
        )
        return result.to_dict()

    @app.post("/api/agent/stop")
    async def api_agent_stop():
        hub.agent.request_stop()
        return {"ok": True, "message": "已發出緊急停止指令"}

    @app.post("/api/confirm/{confirmation_id}")
    async def api_confirm(confirmation_id: str, req: ConfirmReq):
        ok = hub.agent.resolve_confirmation(confirmation_id, req.approved)
        if not ok:
            raise HTTPException(status_code=404, detail="找不到該筆安全確認請求（可能已逾時）")
        return {"ok": True, "approved": req.approved}

    # ---------------- Gemini Live 即時語音＋實時看 iPhone 畫面 WebSocket ----------------
    @app.websocket("/ws/live")
    async def ws_live(websocket: WebSocket):
        await websocket.accept()
        api_key = hub.config.gemini_api_key
        if not api_key:
            await websocket.send_json({"type": "error", "message": "尚未設定 GEMINI_API_KEY，請先在右側貼上金鑰並驗證。"})
            await websocket.close()
            return

        async def send_json(data: Dict[str, Any]) -> None:
            await websocket.send_json(data)

        async def send_audio(pcm24k: bytes) -> None:
            await websocket.send_bytes(pcm24k)

        live_bridge = LiveVoiceVisionBridge(
            config=hub.config,
            bridge=hub.bridge,
            agent=hub.agent,
            send_json=send_json,
            send_audio_pcm24k=send_audio,
        )

        runner = asyncio.create_task(live_bridge.run(api_key=api_key))
        try:
            while True:
                msg = await websocket.receive()
                if msg["type"] == "websocket.disconnect":
                    break
                if msg.get("bytes"):
                    await live_bridge.send_user_pcm16k(msg["bytes"])
                elif msg.get("text"):
                    try:
                        payload = json.loads(msg["text"])
                    except json.JSONDecodeError:
                        continue
                    mtype = payload.get("type")
                    if mtype == "text":
                        await live_bridge.send_user_text(str(payload.get("text", "")))
                    elif mtype == "audio_end":
                        await live_bridge.send_audio_stream_end()
                    elif mtype == "toggle_vision":
                        live_bridge.vision_streaming_enabled = bool(payload.get("enabled", True))
                        await websocket.send_json(
                            {"type": "vision_toggled", "enabled": live_bridge.vision_streaming_enabled}
                        )
                    elif mtype == "confirm":
                        hub.agent.resolve_confirmation(
                            str(payload.get("confirmation_id", "")),
                            bool(payload.get("approved", False)),
                        )
                    elif mtype == "stop_task":
                        hub.agent.request_stop()
        except WebSocketDisconnect:
            pass
        finally:
            live_bridge.stop()
            runner.cancel()
            try:
                await runner
            except (asyncio.CancelledError, Exception):
                pass

    # ---------------- 樂鑫官方 espressif/esp-box（chatgpt_demo）零改碼相容端點 ----------------
    @app.get("/v1/models")
    async def box3_list_models():
        return {
            "object": "list",
            "data": [
                {"id": hub.config.gemini_smart_model, "object": "model"},
                {"id": hub.config.gemini_fast_model, "object": "model"},
                {"id": hub.config.gemini_live_model, "object": "model"},
                {"id": hub.config.gemini_stt_model, "object": "model"},
                {"id": hub.config.gemini_tts_model, "object": "model"},
            ],
        }

    @app.post("/v1/audio/transcriptions")
    async def box3_audio_transcriptions(
        file: UploadFile = File(...),
        model: str = Form("whisper-1"),
        language: Optional[str] = Form(None),
        response_format: Optional[str] = Form("json"),
        authorization: Optional[str] = Header(default=None),
    ):
        api_key = hub.config.resolve_api_key(authorization)
        if not api_key:
            return _openai_error(401, "invalid_api_key: 伺服器與 BOX-3 皆未設定有效的 GEMINI_API_KEY 或金鑰錯誤", "invalid_api_key")
        audio_bytes = await file.read()
        if not audio_bytes:
            return _openai_error(400, "錄音檔內容為空")
        if len(audio_bytes) > MAX_UPLOAD_BYTES:
            return _openai_error(413, "錄音檔超過 10MB 上限")
        result = await hub.box3_gateway.handle_audio_transcription(
            audio_bytes=audio_bytes,
            filename=file.filename or "audio.wav",
            api_key=api_key,
        )
        return JSONResponse(content=result)

    @app.post("/v1/chat/completions")
    async def box3_chat_completions(
        request: Request,
        authorization: Optional[str] = Header(default=None),
    ):
        api_key = hub.config.resolve_api_key(authorization)
        if not api_key:
            return _openai_error(401, "invalid_api_key: 請設定 GEMINI_API_KEY 或檢查 BOX3_SHARED_SECRET", "invalid_api_key")
        body = await request.json()
        messages = body.get("messages", [])
        result = await hub.box3_gateway.handle_chat_completion(messages=messages, api_key=api_key)
        return JSONResponse(content=result)

    @app.post("/v1/audio/speech")
    async def box3_audio_speech(
        request: Request,
        authorization: Optional[str] = Header(default=None),
    ):
        api_key = hub.config.resolve_api_key(authorization)
        if not api_key:
            return _openai_error(401, "invalid_api_key: 請設定 GEMINI_API_KEY 或檢查 BOX3_SHARED_SECRET", "invalid_api_key")
        body = await request.json()
        text = str(body.get("input", "")).strip()
        if not text:
            return _openai_error(400, "input 文字不可為空")
        mp3_bytes = await hub.box3_gateway.handle_audio_speech(text=text, api_key=api_key)
        return Response(
            content=mp3_bytes,
            media_type="audio/mpeg",
            headers={"Content-Length": str(len(mp3_bytes))},
        )

    return app


app = create_app()
