"""Gemini 雙模型視覺操控引擎（最順暢 Flash 點擊 ＋ 最聰明 Argon 規劃與卡關接手 ＋ 安全確認閘門）。"""

from __future__ import annotations

import asyncio
import base64
import json
import re
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable, Dict, List, Optional, Tuple

from google import genai

from app.config import AppConfig, DANGEROUS_ACTION_KEYWORDS
from app.iphone_bridge import ActionResult, IPhoneBridge, ScreenFrame

# 結構化 JSON 輸出規格（完全符合 Google Interactions API 2026-05+ 新版 response_format）
ACTION_RESPONSE_FORMAT: Dict[str, Any] = {
    "type": "text",
    "mime_type": "application/json",
    "schema": {
        "type": "object",
        "properties": {
            "screen_summary": {
                "type": "string",
                "description": "用一句臺灣繁體中文描述現在手機畫面上看到什麼。",
            },
            "action": {
                "type": "string",
                "enum": ["tap", "longpress", "swipe", "type", "keys", "home", "wait", "done", "ask_user"],
                "description": "下一步要執行的操作類型。",
            },
            "x": {
                "type": "integer",
                "description": "標準化 X 座標（0 到 1000，0 為最左、1000 為最右）。",
            },
            "y": {
                "type": "integer",
                "description": "標準化 Y 座標（0 到 1000，0 為最上、1000 為最下）。",
            },
            "x2": {"type": "integer", "description": "滑動終點 X（0 到 1000）。"},
            "y2": {"type": "integer", "description": "滑動終點 Y（0 到 1000）。"},
            "text": {
                "type": "string",
                "description": "要輸入的文字（注意 ESP32 鍵盤僅支援 ASCII 或拼音，打中文請用拼音或切英文）。",
            },
            "keys": {
                "type": "string",
                "description": "按鍵組合，例如 enter、backspace、cmd+a、ctrl+space。",
            },
            "reason": {
                "type": "string",
                "description": "用簡單白話說明為什麼做這一步。",
            },
            "final_reply": {
                "type": "string",
                "description": "當 action 為 done 或 ask_user 時，要念給主人聽並顯示在螢幕上的繁體中文結果。",
            },
            "confidence": {
                "type": "number",
                "description": "對這一步準確率的信心（0.0 到 1.0）。",
            },
            "requires_confirmation": {
                "type": "boolean",
                "description": "若是付款、轉帳、結帳、刪除、寄出重要訊息等高風險動作，必須設為 true。",
            },
            "escalate_to_smart": {
                "type": "boolean",
                "description": "畫面太複雜或找不到按鈕時設為 true，交給最聰明旗艦模型處理。",
            },
        },
        "required": ["screen_summary", "action", "reason"],
    },
}

VISION_SYSTEM_INSTRUCTION = """你是專業的 iPhone 視覺操控代理人，透過 ESP32-S3 模擬滑鼠鍵盤操作一支真實 iPhone。
規則：
1. 全程使用臺灣正體繁體中文，語氣口語簡潔。
2. 所有座標請以「0 到 1000 的標準化比例」回傳（左上角 0,0；右下角 1000,1000），系統會自動換算成真實像素。
3. 每次只做「一個明確動作」，執行完會收到最新截圖。
4. ESP32 鍵盤是標準 HID 鍵盤：輸入英文數字直接給 text；要輸入中文時請先切鍵盤（keys="ctrl+space"）再輸入拼音，或優先點現有畫面按鈕。
5. 【最高安全鐵律】只要這一步會碰到付款、結帳、轉帳、扣款、刪除檔案／帳號、重置手機、對外送出金錢或敏感資料，必須把 requires_confirmation 設為 true，並在 reason 寫清楚準備點什麼。
6. 若目標已經完成，action 選 "done" 並在 final_reply 用白話回報結果。
"""


def norm_to_pixel(x_norm: Any, y_norm: Any, width: int, height: int) -> Tuple[int, int]:
    """將 0..1000 標準化座標精準換算為真實手機截圖像素，並防呆夾在畫面邊界內（防 None/異常值）。"""
    try:
        cx_val = 500 if x_norm is None else int(float(x_norm))
    except (TypeError, ValueError):
        cx_val = 500
    try:
        cy_val = 500 if y_norm is None else int(float(y_norm))
    except (TypeError, ValueError):
        cy_val = 500
    cx = max(0, min(1000, cx_val))
    cy = max(0, min(1000, cy_val))
    px = max(1, min(max(1, width - 1), round(cx / 1000.0 * width)))
    py = max(1, min(max(1, height - 1), round(cy / 1000.0 * height)))
    return px, py


def is_dangerous_action(decision: Dict[str, Any]) -> bool:
    """檢查這一步是否命中安全紅線（英文詞界＋中文關鍵字精準過濾，避免誤攔「查詢餘額」等安全詞）。"""
    if decision.get("requires_confirmation") is True:
        return True
    blob = " ".join(
        str(decision.get(k, "") or "")
        for k in ("reason", "screen_summary", "text", "final_reply")
    ).lower()
    for kw in DANGEROUS_ACTION_KEYWORDS:
        k = kw.lower()
        if re.match(r"^[a-z0-9_ ]+$", k):
            if re.search(rf"\b{re.escape(k)}\b", blob):
                return True
        else:
            if k in blob:
                return True
    return False


@dataclass
class PendingConfirmation:
    confirmation_id: str
    goal: str
    step_index: int
    decision: Dict[str, Any]
    event: asyncio.Event = field(default_factory=asyncio.Event)
    approved: Optional[bool] = None


@dataclass
class AgentStepLog:
    step: int
    model_used: str
    screen_summary: str
    action: str
    reason: str
    executed: bool
    result_message: str
    pixel_point: Optional[Tuple[int, int]] = None
    safety_paused: bool = False


@dataclass
class AgentRunResult:
    ok: bool
    goal: str
    final_reply: str
    steps: List[AgentStepLog] = field(default_factory=list)
    models_used: List[str] = field(default_factory=list)
    stopped_reason: str = ""

    def to_dict(self) -> Dict[str, Any]:
        return {
            "ok": self.ok,
            "goal": self.goal,
            "final_reply": self.final_reply,
            "models_used": self.models_used,
            "stopped_reason": self.stopped_reason,
            "steps": [
                {
                    "step": s.step,
                    "model_used": s.model_used,
                    "screen_summary": s.screen_summary,
                    "action": s.action,
                    "reason": s.reason,
                    "executed": s.executed,
                    "result_message": s.result_message,
                    "pixel_point": list(s.pixel_point) if s.pixel_point else None,
                    "safety_paused": s.safety_paused,
                }
                for s in self.steps
            ],
        }


EventCallback = Callable[[Dict[str, Any]], Awaitable[None]]


class DualModelVisionAgent:
    """
    雙模型視覺操控大腦：
    - 平常使用 fast_model（gemini-3.8-flash）追求最快點擊速度；
    - 卡關（畫面連續沒變）、低信心、或複雜任務時，自動升級切換給 smart_model（gemini-4-argon）接手！
    """

    def __init__(
        self,
        config: AppConfig,
        bridge: IPhoneBridge,
        client_factory: Optional[Callable[[str], Any]] = None,
    ) -> None:
        self.config = config
        self.bridge = bridge
        self._client_factory = client_factory or (lambda k: genai.Client(api_key=k, http_options={"timeout": 30.0}))
        self._client_cache: Dict[str, Any] = {}
        self._task_lock = asyncio.Lock()
        self._cancel_flag = False
        self._running = False
        self._pending_confirmations: Dict[str, PendingConfirmation] = {}

    def _get_client(self, api_key: str) -> Any:
        client = self._client_cache.get(api_key)
        if client is None:
            client = self._client_factory(api_key)
            self._client_cache[api_key] = client
        return client

    @property
    def is_running(self) -> bool:
        return self._running

    def request_stop(self) -> None:
        self._cancel_flag = True
        for pc in self._pending_confirmations.values():
            if pc.approved is None:
                pc.approved = False
                pc.event.set()

    def resolve_confirmation(self, confirmation_id: str, approved: bool) -> bool:
        pc = self._pending_confirmations.get(confirmation_id)
        if not pc:
            return False
        pc.approved = approved
        pc.event.set()
        return True

    def list_pending_confirmations(self) -> List[Dict[str, Any]]:
        return [
            {
                "confirmation_id": pc.confirmation_id,
                "goal": pc.goal,
                "step_index": pc.step_index,
                "action": pc.decision.get("action"),
                "reason": pc.decision.get("reason"),
                "screen_summary": pc.decision.get("screen_summary"),
            }
            for pc in self._pending_confirmations.values()
            if pc.approved is None
        ]

    def _select_model(
        self,
        step_index: int,
        stalls: int,
        prefer_smart: bool,
        escalated: bool,
    ) -> str:
        """雙模型自動選模邏輯：卡關或要求旗艦大腦時改派 smart_model，其餘用 fast_model 跑最順。"""
        if prefer_smart or escalated or stalls >= self.config.agent_escalate_after_stalls:
            return self.config.gemini_smart_model
        return self.config.gemini_fast_model

    def _call_vision_model_sync(
        self,
        api_key: str,
        model_id: str,
        frame: ScreenFrame,
        prompt: str,
        thinking_level: str = "low",
    ) -> Dict[str, Any]:
        """使用最新 Google Interactions API 送出圖片並強制回傳結構化 JSON（零棄用參數）。"""
        client = self._get_client(api_key)
        b64_img = base64.b64encode(frame.jpeg_bytes).decode("utf-8")
        last_exc: Optional[Exception] = None
        for attempt in range(3):
            try:
                interaction = client.interactions.create(
                    model=model_id,
                    system_instruction=VISION_SYSTEM_INSTRUCTION,
                    input=[
                        {"type": "text", "text": prompt},
                        {
                            "type": "image",
                            "data": b64_img,
                            "mime_type": "image/jpeg",
                        },
                    ],
                    response_format=ACTION_RESPONSE_FORMAT,
                    generation_config={"thinking_level": thinking_level},
                )
                raw_text = (getattr(interaction, "output_text", None) or "").strip()
                if not raw_text:
                    raise RuntimeError(f"模型 {model_id} 回傳空結果")
                try:
                    return json.loads(raw_text)
                except json.JSONDecodeError:
                    m = re.search(r"\{.*\}", raw_text, re.DOTALL)
                    if m:
                        return json.loads(m.group(0))
                    raise
            except Exception as exc:
                last_exc = exc
                msg = str(exc).lower()
                if attempt < 2 and any(code in msg for code in ("429", "503", "timeout", "unavailable")):
                    time.sleep(0.4 * (2 ** attempt))
                    continue
                raise
        raise last_exc or RuntimeError(f"模型 {model_id} 呼叫失敗")

    async def inspect_screen_and_answer(
        self,
        question: str,
        api_key: Optional[str] = None,
        use_smart: bool = True,
    ) -> Dict[str, Any]:
        """單純「看現在 iPhone 畫面回答問題」（不點擊手機），適合讀帳單、看簡訊、翻譯螢幕文字。"""
        key = api_key or self.config.gemini_api_key
        if not key:
            raise ValueError("尚未設定 GEMINI_API_KEY")
        frame = await self.bridge.capture_screenshot(force_fresh=True)
        model_id = self.config.gemini_smart_model if use_smart else self.config.gemini_fast_model

        def _ask() -> str:
            client = self._client_factory(key)
            b64_img = base64.b64encode(frame.jpeg_bytes).decode("utf-8")
            interaction = client.interactions.create(
                model=model_id,
                system_instruction="你是看懂 iPhone 畫面的貼心語音助理，請一律用口語化的臺灣正體繁體中文精準回答使用者問題，不要念 Markdown 符號。",
                input=[
                    {"type": "text", "text": question},
                    {"type": "image", "data": b64_img, "mime_type": "image/jpeg"},
                ],
                generation_config={"thinking_level": "low"},
            )
            return (getattr(interaction, "output_text", None) or "").strip()

        answer = await asyncio.to_thread(_ask)
        return {
            "answer": answer,
            "model_used": model_id,
            "frame_size": [frame.width, frame.height],
            "frame_source": frame.source,
        }

    async def run_task(
        self,
        goal: str,
        api_key: Optional[str] = None,
        prefer_smart: bool = False,
        max_steps: Optional[int] = None,
        on_event: Optional[EventCallback] = None,
    ) -> AgentRunResult:
        """執行完整的「截圖 → Gemini 雙模型看圖決策 → 安全檢查 → ESP32 執行 → 驗證下一幀」閉環任務（單軌互斥）。"""
        async with self._task_lock:
            return await self._run_task_locked(
                goal=goal,
                api_key=api_key,
                prefer_smart=prefer_smart,
                max_steps=max_steps,
                on_event=on_event,
            )

    async def _run_task_locked(
        self,
        goal: str,
        api_key: Optional[str] = None,
        prefer_smart: bool = False,
        max_steps: Optional[int] = None,
        on_event: Optional[EventCallback] = None,
    ) -> AgentRunResult:
        key = api_key or self.config.gemini_api_key
        if not key:
            return AgentRunResult(ok=False, goal=goal, final_reply="尚未填入 GEMINI_API_KEY，無法啟動視覺大腦。", stopped_reason="no_key")

        self._cancel_flag = False
        self._running = True
        limit = max_steps or self.config.agent_max_steps
        steps: List[AgentStepLog] = []
        models_used: List[str] = []
        history_notes: List[str] = []
        last_hash = ""
        stalls = 0
        escalated = False

        async def emit(payload: Dict[str, Any]) -> None:
            if on_event:
                await on_event(payload)

        try:
            await emit({"type": "agent_status", "state": "controlling", "message": f"開始執行任務：{goal}"})
            for step_idx in range(1, limit + 1):
                if self._cancel_flag:
                    return AgentRunResult(
                        ok=False,
                        goal=goal,
                        final_reply="已依照你的指令停止操作 iPhone。",
                        steps=steps,
                        models_used=models_used,
                        stopped_reason="cancelled",
                    )

                frame = await self.bridge.capture_screenshot(force_fresh=True)
                if last_hash and frame.sha256 == last_hash:
                    stalls += 1
                else:
                    stalls = 0
                last_hash = frame.sha256

                model_id = self._select_model(step_idx, stalls, prefer_smart, escalated)
                thinking = "medium" if model_id == self.config.gemini_smart_model else "low"
                if model_id not in models_used:
                    models_used.append(model_id)

                hist_text = "\n".join(history_notes[-6:]) if history_notes else "（尚無前序步驟）"
                prompt = (
                    f"使用者目標：{goal}\n"
                    f"目前步數：第 {step_idx}/{limit} 步（螢幕解析度 {frame.width}x{frame.height}）\n"
                    f"連續畫面未變化次數：{stalls}\n"
                    f"前幾步紀錄：\n{hist_text}\n"
                    "請看這張最新的 iPhone 截圖，決定下一步最精準的單一動作。"
                )

                await emit(
                    {
                        "type": "agent_step_thinking",
                        "step": step_idx,
                        "model": model_id,
                        "stalls": stalls,
                    }
                )

                try:
                    decision = await asyncio.to_thread(
                        self._call_vision_model_sync, key, model_id, frame, prompt, thinking
                    )
                except Exception as exc:
                    # 若旗艦模型尚未開通付費帳單而失敗，自動降級回 fast_model 再試一次
                    if model_id != self.config.gemini_fast_model:
                        fallback_model = self.config.gemini_fast_model
                        if fallback_model not in models_used:
                            models_used.append(fallback_model)
                        decision = await asyncio.to_thread(
                            self._call_vision_model_sync, key, fallback_model, frame, prompt, "low"
                        )
                        model_id = fallback_model
                    else:
                        return AgentRunResult(
                            ok=False,
                            goal=goal,
                            final_reply=f"呼叫 Gemini 視覺模型失敗：{exc}",
                            steps=steps,
                            models_used=models_used,
                            stopped_reason="model_error",
                        )

                # 若高速模型主動要求升級，立刻改用最聰明模型重算這一步
                if (
                    decision.get("escalate_to_smart")
                    and model_id != self.config.gemini_smart_model
                ):
                    escalated = True
                    smart_id = self.config.gemini_smart_model
                    if smart_id not in models_used:
                        models_used.append(smart_id)
                    decision = await asyncio.to_thread(
                        self._call_vision_model_sync, key, smart_id, frame, prompt, "medium"
                    )
                    model_id = smart_id

                action = str(decision.get("action", "wait")).lower()
                reason = str(decision.get("reason", ""))
                summary = str(decision.get("screen_summary", ""))

                if action == "done":
                    final_reply = str(decision.get("final_reply") or reason or "任務已完成！")
                    steps.append(
                        AgentStepLog(step_idx, model_id, summary, action, reason, True, final_reply)
                    )
                    await emit({"type": "agent_done", "step": step_idx, "reply": final_reply})
                    return AgentRunResult(
                        ok=True,
                        goal=goal,
                        final_reply=final_reply,
                        steps=steps,
                        models_used=models_used,
                        stopped_reason="completed",
                    )

                if action == "ask_user":
                    question_text = str(decision.get("final_reply") or reason or "需要你幫忙確認一下下一步。")
                    steps.append(
                        AgentStepLog(step_idx, model_id, summary, action, reason, False, question_text)
                    )
                    await emit({"type": "agent_ask_user", "step": step_idx, "question": question_text})
                    return AgentRunResult(
                        ok=True,
                        goal=goal,
                        final_reply=question_text,
                        steps=steps,
                        models_used=models_used,
                        stopped_reason="ask_user",
                    )

                # 安全閘門：遇到付款／轉帳／刪檔強制暫停問主人
                safety_paused = False
                if self.config.safety_confirm_required and is_dangerous_action(decision):
                    safety_paused = True
                    cid = uuid.uuid4().hex[:8]
                    pc = PendingConfirmation(cid, goal, step_idx, decision)
                    self._pending_confirmations[cid] = pc
                    await emit(
                        {
                            "type": "safety_confirmation_required",
                            "confirmation_id": cid,
                            "step": step_idx,
                            "action": action,
                            "reason": reason,
                            "screen_summary": summary,
                        }
                    )
                    try:
                        await asyncio.wait_for(pc.event.wait(), timeout=120.0)
                    except asyncio.TimeoutError:
                        pc.approved = False
                    finally:
                        self._pending_confirmations.pop(cid, None)

                    if not pc.approved:
                        msg = f"安全閘門已攔截高風險動作（{reason}），未經主人同意不執行。"
                        steps.append(
                            AgentStepLog(step_idx, model_id, summary, action, reason, False, msg, safety_paused=True)
                        )
                        return AgentRunResult(
                            ok=False,
                            goal=goal,
                            final_reply=msg,
                            steps=steps,
                            models_used=models_used,
                            stopped_reason="safety_rejected",
                        )

                # 實際透過 Seeed XIAO ESP32S3 執行動作
                px_pt: Optional[Tuple[int, int]] = None
                res: ActionResult
                if action == "tap":
                    px, py = norm_to_pixel(decision.get("x", 500), decision.get("y", 500), frame.width, frame.height)
                    px_pt = (px, py)
                    res = await self.bridge.tap(px, py, aim=True)
                elif action == "longpress":
                    px, py = norm_to_pixel(decision.get("x", 500), decision.get("y", 500), frame.width, frame.height)
                    px_pt = (px, py)
                    res = await self.bridge.longpress(px, py)
                elif action == "swipe":
                    x1, y1 = norm_to_pixel(decision.get("x", 500), decision.get("y", 700), frame.width, frame.height)
                    x2, y2 = norm_to_pixel(decision.get("x2", 500), decision.get("y2", 300), frame.width, frame.height)
                    px_pt = (x2, y2)
                    res = await self.bridge.swipe(x1, y1, x2, y2)
                elif action == "type":
                    res = await self.bridge.type_text(str(decision.get("text", "")))
                elif action == "keys":
                    res = await self.bridge.press_keys(str(decision.get("keys", "enter")))
                elif action == "home":
                    res = await self.bridge.press_home()
                else:
                    await asyncio.sleep(1.0)
                    res = ActionResult(ok=True, command=["wait"], message="等待畫面載入 1 秒")

                step_log = AgentStepLog(
                    step=step_idx,
                    model_used=model_id,
                    screen_summary=summary,
                    action=action,
                    reason=reason,
                    executed=res.ok,
                    result_message=res.message,
                    pixel_point=px_pt,
                    safety_paused=safety_paused,
                )
                steps.append(step_log)
                history_notes.append(f"第{step_idx}步 [{model_id}] {action}: {reason} -> {res.message}")
                await emit(
                    {
                        "type": "agent_step_done",
                        "step": step_idx,
                        "model": model_id,
                        "action": action,
                        "reason": reason,
                        "result": res.message,
                        "pixel_point": list(px_pt) if px_pt else None,
                    }
                )
                # 稍微等 iOS 動畫穩定再抓下一幀
                await asyncio.sleep(0.6 if self.bridge.mode == "live" else 0.15)

            return AgentRunResult(
                ok=False,
                goal=goal,
                final_reply=f"已達單次最多 {limit} 步上限，建議檢視目前 iPhone 畫面再決定是否繼續。",
                steps=steps,
                models_used=models_used,
                stopped_reason="max_steps",
            )
        finally:
            self._running = False
