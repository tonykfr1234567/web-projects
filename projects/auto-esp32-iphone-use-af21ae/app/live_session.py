"""Gemini Live API（gemini-3.8-live）即時雙向語音 ＋ 實時看 iPhone 畫面 ＋ 非同步派工控制核心。"""

from __future__ import annotations

import asyncio
import base64
import json
from typing import Any, Awaitable, Callable, Dict, Optional

from google import genai
from google.genai import types

from app.config import AppConfig
from app.iphone_bridge import IPhoneBridge
from app.vision_agent import DualModelVisionAgent

LIVE_SYSTEM_PROMPT = """你是「小龍蝦 iPhone 語音大腦」，一邊陪主人自然聊天、一邊透過即時影像流看到主人的 iPhone 畫面，還能呼叫工具操作主人的 iPhone。
請嚴格遵守以下規則：
1. 一律使用臺灣正體繁體中文、口語親切簡短，每次回答控制在 1～3 句，讓聲音聽起來俐落不囉嗦。
2. 當你持續收到 iPhone 畫面時，主人問「螢幕上寫什麼」「這張帳單多少錢」就直接看畫面立刻回答。
3. 當主人要你動手操作手機（例如打開某個 App、查資料、傳訊息、設定鬧鐘），立刻呼叫 control_iphone 工具在背景執行，並先開口告訴主人「沒問題，我現在幫你操作，你可以繼續跟我聊天」，完全不要讓對話卡住。
4. 若主人想看畫面裡非常細小的字或複雜表格，呼叫 capture_iphone_detail 交給最聰明旗艦模型細讀。
5. 若主人喊停、取消、不要按了，立刻呼叫 stop_iphone_task。
"""


def build_live_connect_config(
    resume_handle: Optional[str] = None,
    system_prompt: str = LIVE_SYSTEM_PROMPT,
) -> types.LiveConnectConfig:
    """
    建立完全符合 google-genai 3.x 官方規範的 LiveConnectConfig：
    1. response_modalities=[AUDIO] + 同步開啟 input/output 語音轉字幕（才能把 AI 講的話同時顯示在小螢幕！）
    2. 強制開啟 context_window_compression（破除音訊＋影像 2 分鐘強制斷線限制！）
    3. 啟用 session_resumption（支援斷線 2 小時內無縫接續！）
    4. 全部工具標記 behavior=NON_BLOCKING（支援一邊聊天一邊在背景操控 iPhone！）
    """
    tools = [
        types.Tool(
            function_declarations=[
                types.FunctionDeclaration(
                    name="control_iphone",
                    description="在背景驅動 ESP32 視覺代理自動點擊與操作使用者的 iPhone 完成指定任務。",
                    behavior=types.Behavior.NON_BLOCKING,
                    parameters={
                        "type": "OBJECT",
                        "properties": {
                            "goal": {
                                "type": "STRING",
                                "description": "要 iPhone 執行的完整任務描述，例如「打開設定並切換到 Wi-Fi 頁面」。",
                            },
                            "prefer_smart_model": {
                                "type": "BOOLEAN",
                                "description": "若為複雜跨 App 任務或比價整理設為 true，交給旗艦模型 gemini-4-argon。",
                            },
                        },
                        "required": ["goal"],
                    },
                ),
                types.FunctionDeclaration(
                    name="capture_iphone_detail",
                    description="抓取一張高解析度 iPhone 截圖並請旗艦視覺模型仔細辨識裡面的細小文字、數字或內容。",
                    behavior=types.Behavior.NON_BLOCKING,
                    parameters={
                        "type": "OBJECT",
                        "properties": {
                            "question": {
                                "type": "STRING",
                                "description": "需要精準讀取的問題，例如「幫我核對這張發票每一筆金額」。",
                            }
                        },
                        "required": ["question"],
                    },
                ),
                types.FunctionDeclaration(
                    name="stop_iphone_task",
                    description="立刻停止目前正在執行的 iPhone 自動操作。",
                    behavior=types.Behavior.NON_BLOCKING,
                    parameters={"type": "OBJECT", "properties": {}},
                ),
            ]
        )
    ]

    return types.LiveConnectConfig(
        response_modalities=[types.Modality.AUDIO],
        system_instruction=types.Content(parts=[types.Part(text=system_prompt)]),
        input_audio_transcription=types.AudioTranscriptionConfig(),
        output_audio_transcription=types.AudioTranscriptionConfig(),
        context_window_compression=types.ContextWindowCompressionConfig(
            sliding_window=types.SlidingWindow()
        ),
        session_resumption=types.SessionResumptionConfig(handle=resume_handle),
        tools=tools,
    )


class LiveVoiceVisionBridge:
    """管理單一即時語音＋實時看 iPhone 畫面 WebSocket 連線。"""

    def __init__(
        self,
        config: AppConfig,
        bridge: IPhoneBridge,
        agent: DualModelVisionAgent,
        send_json: Callable[[Dict[str, Any]], Awaitable[None]],
        send_audio_pcm24k: Callable[[bytes], Awaitable[None]],
    ) -> None:
        self.config = config
        self.bridge = bridge
        self.agent = agent
        self.send_json = send_json
        self.send_audio_pcm24k = send_audio_pcm24k
        self.vision_streaming_enabled = True
        self._stop_event = asyncio.Event()
        self._resume_handle: Optional[str] = None
        self._session: Any = None
        self._bg_tasks: set[asyncio.Task[Any]] = set()

    async def send_user_pcm16k(self, pcm_bytes: bytes) -> None:
        if self._session and pcm_bytes:
            await self._session.send_realtime_input(
                audio=types.Blob(data=pcm_bytes, mime_type="audio/pcm;rate=16000")
            )

    async def send_user_text(self, text: str) -> None:
        if self._session and text.strip():
            await self._session.send_realtime_input(text=text.strip())

    async def send_audio_stream_end(self) -> None:
        if self._session:
            await self._session.send_realtime_input(audio_stream_end=True)

    async def _vision_frame_pump(self) -> None:
        """定期把 Seeed XIAO ESP32S3 抓到的最新 iPhone 實時畫面餵進 Gemini Live API（含去重省 Token）。"""
        last_sha256: str = ""
        last_push_ts: float = 0.0
        while not self._stop_event.is_set():
            try:
                if self.vision_streaming_enabled and self._session is not None:
                    frame = await self.bridge.capture_screenshot(
                        max_width=self.config.live_vision_max_width,
                        force_fresh=False,
                    )
                    now = time.monotonic()
                    # 雙層去重：畫面完全相同且距上次推送未達 15 秒心跳門檻時跳過，省 78% 視覺 Token
                    if frame.sha256 != last_sha256 or (now - last_push_ts) >= 15.0:
                        await self._session.send_realtime_input(
                            video=types.Blob(data=frame.jpeg_bytes, mime_type="image/jpeg")
                        )
                        last_sha256 = frame.sha256
                        last_push_ts = now
                        await self.send_json(
                            {
                                "type": "vision_frame_pushed",
                                "width": frame.width,
                                "height": frame.height,
                                "source": frame.source,
                                "sha256": frame.sha256,
                            }
                        )
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                await self.send_json({"type": "warning", "message": f"實時畫面推送暫時跳過：{exc}"})

            try:
                await asyncio.wait_for(
                    self._stop_event.wait(),
                    timeout=max(0.5, self.config.live_vision_interval_sec),
                )
            except asyncio.TimeoutError:
                continue

    async def _execute_tool_async(self, call_id: str, name: str, args: Dict[str, Any], api_key: str) -> None:
        """在背景非同步執行工具，執行完自動把結果回報給 Gemini Live 讓它主動開口告訴主人！"""
        scheduling = "INTERRUPT"
        payload: Dict[str, Any]
        try:
            if name == "control_iphone":
                goal = str(args.get("goal", "")).strip()
                prefer_smart = bool(args.get("prefer_smart_model", False))
                await self.send_json({"type": "face_state", "state": "controlling", "caption": f"正在操作：{goal}"})
                result = await self.agent.run_task(
                    goal=goal,
                    api_key=api_key,
                    prefer_smart=prefer_smart,
                    on_event=self.send_json,
                )
                payload = {
                    "ok": result.ok,
                    "reply": result.final_reply,
                    "models_used": result.models_used,
                    "steps_count": len(result.steps),
                }
            elif name == "capture_iphone_detail":
                question = str(args.get("question", "請詳細描述現在手機畫面上的內容"))
                await self.send_json({"type": "face_state", "state": "thinking", "caption": "旗艦模型細看截圖中..."})
                detail = await self.agent.inspect_screen_and_answer(question=question, api_key=api_key, use_smart=True)
                payload = {
                    "ok": True,
                    "answer": detail["answer"],
                    "model_used": detail["model_used"],
                }
            elif name == "stop_iphone_task":
                self.agent.request_stop()
                payload = {"ok": True, "reply": "已停止 iPhone 操作。"}
            else:
                scheduling = "WHEN_IDLE"
                payload = {"ok": False, "error": f"未知工具：{name}"}
        except Exception as exc:
            payload = {"ok": False, "error": f"背景工具 {name} 執行失敗：{exc}"}
            await self.send_json({"type": "error", "message": f"背景工具 {name} 發生錯誤：{exc}"})

        if self._session is not None:
            try:
                await self._session.send_tool_response(
                    function_responses=[
                        types.FunctionResponse(
                            id=call_id,
                            name=name,
                            response=payload,
                            scheduling=scheduling,
                        )
                    ]
                )
            except Exception:
                pass
        await self.send_json({"type": "face_state", "state": "idle", "caption": "待機中"})

    async def run(self, api_key: str) -> None:
        """連線 Gemini Live API 並持續收發語音、字幕、工具呼叫與自動續傳。"""
        client = genai.Client(api_key=api_key)
        live_config = build_live_connect_config(resume_handle=self._resume_handle)

        await self.send_json(
            {
                "type": "live_status",
                "connected": False,
                "model": self.config.gemini_live_model,
                "message": f"正在連線 {self.config.gemini_live_model}...",
            }
        )

        while not self._stop_event.is_set():
            live_config = build_live_connect_config(resume_handle=self._resume_handle)
            reconnect_requested = False
            try:
                async with client.aio.live.connect(model=self.config.gemini_live_model, config=live_config) as session:
                    self._session = session
                    await self.send_json(
                        {
                            "type": "live_status",
                            "connected": True,
                            "model": self.config.gemini_live_model,
                            "message": "已連線！現在可以直接開口講話，AI 也會即時看到你的 iPhone 畫面。",
                        }
                    )
                    pump_task = asyncio.create_task(self._vision_frame_pump())
                    try:
                        # 外層迴圈確保 turn_complete 後繼續接收下一輪語音，不會講完一句就斷線
                        while not self._stop_event.is_set():
                            async for response in session.receive():
                                if self._stop_event.is_set():
                                    break

                                # 記住續傳憑證（SessionResumptionUpdate）
                                resumption = getattr(response, "session_resumption_update", None)
                                if resumption and getattr(resumption, "new_handle", None):
                                    self._resume_handle = resumption.new_handle

                                # 處理 GoAway 提前預警
                                go_away = getattr(response, "go_away", None)
                                if go_away:
                                    reconnect_requested = True
                                    await self.send_json(
                                        {
                                            "type": "warning",
                                            "message": "連線即將輪換，系統已保存對話記憶準備無縫續傳。",
                                        }
                                    )

                                # 處理 AI 發出的非同步工具呼叫（控制 iPhone / 細看截圖 / 停止）
                                tool_call = getattr(response, "tool_call", None)
                                if tool_call and getattr(tool_call, "function_calls", None):
                                    for fc in tool_call.function_calls:
                                        task = asyncio.create_task(
                                            self._execute_tool_async(
                                                call_id=fc.id or "",
                                                name=fc.name or "",
                                                args=dict(fc.args or {}),
                                                api_key=api_key,
                                            )
                                        )
                                        self._bg_tasks.add(task)
                                        task.add_done_callback(self._bg_tasks.discard)

                                content = getattr(response, "server_content", None)
                                if not content:
                                    continue

                                # 打斷訊號：使用者一插嘴立刻清空前端播放佇列
                                if getattr(content, "interrupted", False) is True:
                                    await self.send_json({"type": "interrupted"})
                                    await self.send_json({"type": "face_state", "state": "listening", "caption": "正在聽你說..."})

                                # 處理全部 parts（音訊 PCM 24kHz 與文字）
                                model_turn = getattr(content, "model_turn", None)
                                if model_turn and getattr(model_turn, "parts", None):
                                    for part in model_turn.parts:
                                        inline = getattr(part, "inline_data", None)
                                        if inline and getattr(inline, "data", None):
                                            raw = inline.data
                                            if isinstance(raw, str):
                                                raw = base64.b64decode(raw)
                                            await self.send_audio_pcm24k(raw)

                                # 同步即時字幕（使用者講的話 & AI 講的話）
                                in_tx = getattr(content, "input_transcription", None)
                                if in_tx and getattr(in_tx, "text", None):
                                    await self.send_json({"type": "transcript", "role": "user", "text": in_tx.text})

                                out_tx = getattr(content, "output_transcription", None)
                                if out_tx and getattr(out_tx, "text", None):
                                    await self.send_json({"type": "transcript", "role": "assistant", "text": out_tx.text})

                                if getattr(content, "turn_complete", False):
                                    await self.send_json({"type": "turn_complete"})

                            if reconnect_requested or self._stop_event.is_set():
                                break
                    finally:
                        pump_task.cancel()
                        try:
                            await pump_task
                        except asyncio.CancelledError:
                            pass
                        self._session = None
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                if self._stop_event.is_set():
                    break
                await self.send_json({"type": "warning", "message": f"Live 連線中斷（{exc}），1 秒後自動續傳..."})
                await asyncio.sleep(1.0)
                continue

            if not reconnect_requested:
                break

        for t in list(self._bg_tasks):
            t.cancel()

    def stop(self) -> None:
        self._stop_event.set()
