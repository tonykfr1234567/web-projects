"""LINE 異常推播通知模組（用於偵測斷線或「其他裝置登入」時即時通知使用者）。

支援兩種推播管道（於 config.local.yaml 的 line_notify 區塊設定）：
1. LINE Messaging API 官方 Push Message（channel_access_token + target_user_id）
2. 自訂轉發 Webhook（webhook_url，例如 N100 LINE Bot 轉發端點）
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

import httpx


@dataclass
class NotifyResult:
    sent: bool
    channel: str
    detail: str


class LineNotifier:
    """發送斷線／頂號警報至 LINE，未設定金鑰時安全寫入日誌而不中斷主程式。"""

    LINE_PUSH_URL = "https://api.line.me/v2/bot/message/push"

    def __init__(
        self,
        config: dict[str, Any],
        instance_name: str = "instance_0",
        logger: Optional[logging.Logger] = None,
    ) -> None:
        line_cfg = config.get("line_notify") or {}
        self.enabled: bool = bool(line_cfg.get("enabled", False))
        self.webhook_url: str = str(line_cfg.get("webhook_url") or "").strip()
        self.channel_access_token: str = str(line_cfg.get("channel_access_token") or "").strip()
        self.target_user_id: str = str(line_cfg.get("target_user_id") or "").strip()
        self.instance_name = instance_name
        self.log = logger or logging.getLogger(f"wos_bot.notifier.{instance_name}")

    def _has_valid_token(self) -> bool:
        return (
            bool(self.channel_access_token)
            and "PUT_YOUR_" not in self.channel_access_token
            and bool(self.target_user_id)
            and "PUT_YOUR_" not in self.target_user_id
        )

    def send_alert(
        self,
        event_type: str,
        reason: str,
        screenshot_path: Optional[Path] = None,
    ) -> NotifyResult:
        """發送緊急警報訊息至 LINE。"""
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        body_lines = [
            "【無盡冬日自動腳本警報】",
            f"時間：{now_str}",
            f"實例：{self.instance_name}",
            f"事件：{event_type}",
            f"說明：{reason}",
        ]
        if screenshot_path is not None:
            body_lines.append(f"截圖：{screenshot_path.name}")
        text_msg = "\n".join(body_lines)

        if not self.enabled:
            self.log.warning("LINE 通知尚未啟用（config.local.yaml -> line_notify.enabled=false），警報內容：%s", reason)
            return NotifyResult(sent=False, channel="disabled", detail="line_notify.enabled 為 false")

        # 優先走自訂 Webhook（若有填寫）
        if self.webhook_url:
            try:
                payload = {
                    "text": text_msg,
                    "instance": self.instance_name,
                    "event": event_type,
                    "reason": reason,
                    "timestamp": now_str,
                }
                with httpx.Client(timeout=10.0) as client:
                    resp = client.post(self.webhook_url, json=payload)
                    resp.raise_for_status()
                self.log.info("已透過自訂 Webhook 發送 LINE 警報：%s", event_type)
                return NotifyResult(sent=True, channel="webhook", detail=f"HTTP {resp.status_code}")
            except Exception as exc:
                self.log.error("透過自訂 Webhook 發送 LINE 警報失敗：%s", exc)
                if not self._has_valid_token():
                    return NotifyResult(sent=False, channel="webhook", detail=str(exc))

        # 官方 LINE Messaging API Push
        if self._has_valid_token():
            try:
                headers = {
                    "Authorization": f"Bearer {self.channel_access_token}",
                    "Content-Type": "application/json",
                }
                payload = {
                    "to": self.target_user_id,
                    "messages": [{"type": "text", "text": text_msg}],
                }
                with httpx.Client(timeout=10.0) as client:
                    resp = client.post(self.LINE_PUSH_URL, headers=headers, json=payload)
                    resp.raise_for_status()
                self.log.info("已透過 LINE Messaging API 發送警報：%s", event_type)
                return NotifyResult(sent=True, channel="line_messaging_api", detail=f"HTTP {resp.status_code}")
            except Exception as exc:
                self.log.error("透過 LINE Messaging API 發送警報失敗：%s", exc)
                return NotifyResult(sent=False, channel="line_messaging_api", detail=str(exc))

        self.log.warning("line_notify.enabled=true 但尚未設定有效金鑰或 Webhook，警報僅寫入日誌：%s", reason)
        return NotifyResult(sent=False, channel="unconfigured", detail="未設定有效 LINE 權杖或 Webhook")
