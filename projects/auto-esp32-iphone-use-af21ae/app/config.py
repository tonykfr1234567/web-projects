"""設定檔讀取、更新與預設模型規則管理。"""

from __future__ import annotations

import os
import socket
from pathlib import Path
from typing import Dict, List

from pydantic import BaseModel, Field

PROJECT_ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = PROJECT_ROOT / ".env"

# 各角色的官方候選模型優先順序（2026 年 11 月 Google 官方現行穩定版，完全排除已棄用的 2.5/2.0/1.5）
MODEL_CANDIDATES: Dict[str, List[str]] = {
    "live": [
        "gemini-3.8-live",
        "gemini-3.8-live-extended-thinking",
    ],
    "smart": [
        "gemini-4-argon",
        "gemini-4-neon",
        "gemini-4-carbon",
        "gemini-3.8-flash",
        "gemini-4-hydrogen",
    ],
    "fast": [
        "gemini-3.8-flash",
        "gemini-4-hydrogen",
        "gemini-3.6-flash",
        "gemini-3.5-flash-lite",
    ],
    "stt": [
        "gemini-3.5-transcribe",
        "gemini-3.8-flash",
        "gemini-4-hydrogen",
    ],
    "tts": [
        "gemini-3.8-flash-tts",
        "gemini-3.8-flash-lite-tts",
    ],
}

# 遇到以下關鍵動作時，安全閘門會先暫停並請主人確認（避免 AI 誤刷卡、誤轉帳或刪資料）
DANGEROUS_ACTION_KEYWORDS = (
    "付款",
    "支付",
    "結帳",
    "轉帳",
    "匯款",
    "確認扣款",
    "刷卡",
    "下單",
    "購買",
    "刪除",
    "永久刪除",
    "重置",
    "清除所有",
    "登出",
    "發送驗證碼",
    "pay",
    "purchase",
    "checkout",
    "transfer",
    "delete",
    "erase",
    "reset",
)


def load_dotenv_file(path: Path = ENV_FILE) -> Dict[str, str]:
    """簡易解析 .env 檔並寫入 os.environ（不額外依賴 python-dotenv）。"""
    loaded: Dict[str, str] = {}
    if not path.exists():
        return loaded
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        loaded[key] = val
        if key and (key not in os.environ or not os.environ[key]):
            os.environ[key] = val
    return loaded


def save_env_values(updates: Dict[str, str], path: Path = ENV_FILE) -> None:
    """安全更新 .env 裡的設定值，同時同步更新目前程序的環境變數。"""
    existing_lines: List[str] = []
    if path.exists():
        existing_lines = path.read_text(encoding="utf-8").splitlines()
    elif (PROJECT_ROOT / ".env.example").exists():
        existing_lines = (PROJECT_ROOT / ".env.example").read_text(encoding="utf-8").splitlines()

    remaining = dict(updates)
    new_lines: List[str] = []
    for line in existing_lines:
        stripped = line.strip()
        if stripped and not stripped.startswith("#") and "=" in stripped:
            k = stripped.split("=", 1)[0].strip()
            if k in remaining:
                val = str(remaining.pop(k)).replace("\n", "").replace("\r", "")
                new_lines.append(f"{k}={val}")
                os.environ[k] = val
                continue
        new_lines.append(line)

    for k, v in remaining.items():
        val = str(v).replace("\n", "").replace("\r", "")
        new_lines.append(f"{k}={val}")
        os.environ[k] = val

    tmp_path = path.with_suffix(".env.tmp")
    tmp_path.write_text("\n".join(new_lines) + "\n", encoding="utf-8")
    os.replace(tmp_path, path)


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None or raw == "":
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


class AppConfig(BaseModel):
    gemini_api_key: str = Field(default="")
    allow_client_gemini_key: bool = Field(default=True)
    box3_shared_secret: str = Field(default="")
    hub_host: str = Field(default="0.0.0.0")
    hub_port: int = Field(default=8765)

    gemini_live_model: str = Field(default="gemini-3.8-live")
    gemini_smart_model: str = Field(default="gemini-4-argon")
    gemini_fast_model: str = Field(default="gemini-3.8-flash")
    gemini_stt_model: str = Field(default="gemini-3.5-transcribe")
    gemini_tts_model: str = Field(default="gemini-3.8-flash-tts")
    gemini_tts_voice: str = Field(default="Kore")

    iphone_bridge_mode: str = Field(default="auto")
    esp32agent_bin: str = Field(default="esp32agent")
    esp32agent_device: str = Field(default="")

    live_vision_interval_sec: float = Field(default=1.2)
    live_vision_max_width: int = Field(default=540)

    agent_max_steps: int = Field(default=18)
    agent_escalate_after_stalls: int = Field(default=2)
    safety_confirm_required: bool = Field(default=True)

    @classmethod
    def from_env(cls) -> "AppConfig":
        load_dotenv_file()
        return cls(
            gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
            allow_client_gemini_key=_env_bool("ALLOW_CLIENT_GEMINI_KEY", True),
            box3_shared_secret=os.getenv("BOX3_SHARED_SECRET", "").strip(),
            hub_host=os.getenv("HUB_HOST", "0.0.0.0").strip(),
            hub_port=int(os.getenv("HUB_PORT", "8765")),
            gemini_live_model=os.getenv("GEMINI_LIVE_MODEL", "gemini-3.8-live").strip(),
            gemini_smart_model=os.getenv("GEMINI_SMART_MODEL", "gemini-4-argon").strip(),
            gemini_fast_model=os.getenv("GEMINI_FAST_MODEL", "gemini-3.8-flash").strip(),
            gemini_stt_model=os.getenv("GEMINI_STT_MODEL", "gemini-3.5-transcribe").strip(),
            gemini_tts_model=os.getenv("GEMINI_TTS_MODEL", "gemini-3.8-flash-tts").strip(),
            gemini_tts_voice=os.getenv("GEMINI_TTS_VOICE", "Kore").strip(),
            iphone_bridge_mode=os.getenv("IPHONE_BRIDGE_MODE", "auto").strip().lower(),
            esp32agent_bin=os.getenv("ESP32AGENT_BIN", "esp32agent").strip(),
            esp32agent_device=os.getenv("ESP32AGENT_DEVICE", "").strip(),
            live_vision_interval_sec=float(os.getenv("LIVE_VISION_INTERVAL_SEC", "1.2")),
            live_vision_max_width=int(os.getenv("LIVE_VISION_MAX_WIDTH", "540")),
            agent_max_steps=int(os.getenv("AGENT_MAX_STEPS", "18")),
            agent_escalate_after_stalls=int(os.getenv("AGENT_ESCALATE_AFTER_STALLS", "2")),
            safety_confirm_required=_env_bool("SAFETY_CONFIRM_REQUIRED", True),
        )

    def resolve_api_key(self, bearer_token: str | None = None) -> str:
        """優先使用伺服器金鑰（若設 BOX3_SHARED_SECRET 則強制驗證）；若允許設備帶金鑰且為 AIza 開頭則採納之。"""
        token = (bearer_token or "").strip()
        if token.lower().startswith("bearer "):
            token = token[7:].strip()
        if self.box3_shared_secret:
            if token != self.box3_shared_secret and not (self.allow_client_gemini_key and token.startswith("AIza")):
                return ""
        if self.gemini_api_key:
            return self.gemini_api_key
        if self.allow_client_gemini_key and token.startswith("AIza"):
            return token
        return ""

    def masked_key(self) -> str:
        if not self.gemini_api_key:
            return ""
        if len(self.gemini_api_key) <= 10:
            return "*" * len(self.gemini_api_key)
        return f"{self.gemini_api_key[:6]}...{self.gemini_api_key[-4:]}"


def mask_sensitive_text(text: str) -> str:
    """遮罩字串中的 Google API Key（AIza...），避免寫入日誌或回傳給前端。"""
    import re
    if not text:
        return text
    return re.sub(r"AIza[0-9A-Za-z_-]{15,}", lambda m: f"{m.group(0)[:6]}...{m.group(0)[-4:]}", text)


def get_lan_ip() -> str:
    """取得本機在區域網路（Wi-Fi）的實體 IP 位址，排除 VPN／虛擬機網卡，供樂鑫 BOX-3 填入 Base_url。"""
    import ipaddress
    candidates: List[str] = []
    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            ip_str = str(info[4][0])
            if ip_str.startswith("127.") or ip_str.startswith("169.254."):
                continue
            try:
                ip_obj = ipaddress.IPv4Address(ip_str)
                # 排除 Tailscale / CGNAT (100.64.0.0/10)、VirtualBox (192.168.56.x)、Docker/WSL (172.16-31.x.x)
                if ip_obj in ipaddress.IPv4Network("100.64.0.0/10"):
                    continue
                if ip_str.startswith("192.168.56.") or ip_obj in ipaddress.IPv4Network("172.16.0.0/12"):
                    continue
                candidates.append(ip_str)
            except ValueError:
                continue
    except OSError:
        pass

    # 優先回傳常見實體區網 192.168.x.x
    for c in candidates:
        if c.startswith("192.168."):
            return c
    if candidates:
        return candidates[0]

    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.connect(("8.8.8.8", 80))
        return sock.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        sock.close()


def validate_box3_base_url(base_url: str) -> Dict[str, object]:
    """
    驗證樂鑫 espressif/esp-box（chatgpt_demo）的 Base_url 是否符合韌體硬限制：
    1. settings.h 寫死 #define URL_SIZE 64（含結尾 \0，所以最多 63 個字元！）
    2. Kconfig.projbuild 預設結尾有斜線（例如 http://192.168.1.50:8765/v1/）
    """
    url = base_url.strip()
    length = len(url.encode("utf-8"))
    errors: List[str] = []
    if not (url.startswith("http://") or url.startswith("https://")):
        errors.append("網址必須以 http:// 或 https:// 開頭")
    if length >= 64:
        errors.append(
            f"網址長度 {length} 位元組超過樂鑫 esp-box settings.h 的 URL_SIZE 上限（63 字元）"
        )
    if not url.endswith("/v1/"):
        errors.append("建議結尾加上 /v1/（符合 esp-box Kconfig 預設格式）")
    return {
        "url": url,
        "byte_length": length,
        "max_allowed": 63,
        "ok": len(errors) == 0,
        "errors": errors,
    }
