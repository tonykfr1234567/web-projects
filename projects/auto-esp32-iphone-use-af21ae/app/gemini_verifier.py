"""Gemini API Key 與三核模型匹配實測驗證器（含命令列工具）。"""

from __future__ import annotations

import json
import sys
import time
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, Iterable, List, Optional, Set

from google import genai

from app.config import AppConfig, MODEL_CANDIDATES


def _normalize_model_name(name: str) -> str:
    """將 models/gemini-3.8-flash 標準化為 gemini-3.8-flash。"""
    n = (name or "").strip()
    if n.startswith("models/"):
        return n[len("models/") :]
    return n


def match_best_models(
    available_models: Iterable[str],
    preferred: Optional[Dict[str, str]] = None,
) -> Dict[str, Dict[str, Any]]:
    """根據 API Key 實際可見的模型清單，為五個角色配對最聰明且可用的模型。"""
    avail_set: Set[str] = {_normalize_model_name(m) for m in available_models if m}
    pref = preferred or {}
    matched: Dict[str, Dict[str, Any]] = {}

    for role, candidates in MODEL_CANDIDATES.items():
        ordered: List[str] = []
        if role in pref and pref[role]:
            ordered.append(_normalize_model_name(pref[role]))
        for c in candidates:
            if c not in ordered:
                ordered.append(c)

        chosen = None
        for cand in ordered:
            if cand in avail_set:
                chosen = cand
                break

        matched[role] = {
            "preferred": ordered[0] if ordered else "",
            "matched": chosen,
            "available": chosen is not None,
            "is_fallback": chosen is not None and chosen != ordered[0],
            "candidates_checked": ordered,
        }
    return matched


@dataclass
class ProbeResult:
    model: str
    role: str
    ok: bool
    latency_ms: int = 0
    reply_preview: str = ""
    error: str = ""


@dataclass
class VerificationReport:
    key_valid: bool
    total_models_visible: int = 0
    recommended_models: Dict[str, Dict[str, Any]] = field(default_factory=dict)
    probes: List[ProbeResult] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)
    summary: str = ""

    def to_dict(self) -> Dict[str, Any]:
        return {
            "key_valid": self.key_valid,
            "total_models_visible": self.total_models_visible,
            "recommended_models": self.recommended_models,
            "probes": [
                {
                    "model": p.model,
                    "role": p.role,
                    "ok": p.ok,
                    "latency_ms": p.latency_ms,
                    "reply_preview": p.reply_preview,
                    "error": p.error,
                }
                for p in self.probes
            ],
            "warnings": self.warnings,
            "summary": self.summary,
        }


def verify_gemini_api_key(
    api_key: str,
    config: Optional[AppConfig] = None,
    run_live_probes: bool = True,
    client_factory: Optional[Callable[[str], Any]] = None,
) -> VerificationReport:
    """
    真正打 Google Gemini API 驗證金鑰，檢查：
    1. 金鑰是否有效、能看到哪些模型
    2. 雙核心模型（最聰明 Smart + 最順暢 Fast）與即時語音模型（Live）是否匹配
    3. 實際發送最小推論測試（Interactions API，零棄用參數），量測真實回應毫秒數
    """
    cfg = config or AppConfig.from_env()
    key = (api_key or "").strip()
    if not key:
        return VerificationReport(
            key_valid=False,
            warnings=["尚未填入 GEMINI_API_KEY，請至 https://aistudio.google.com/apikey 取得金鑰。"],
            summary="未提供 Gemini API 金鑰。",
        )

    factory = client_factory or (lambda k: genai.Client(api_key=k))
    try:
        client = factory(key)
        raw_models = list(client.models.list())
    except Exception as exc:
        return VerificationReport(
            key_valid=False,
            warnings=[f"連線 Google Gemini API 失敗：{exc}"],
            summary="API 金鑰無效或網路連線失敗。",
        )

    names = [_normalize_model_name(getattr(m, "name", str(m))) for m in raw_models]
    preferred = {
        "live": cfg.gemini_live_model,
        "smart": cfg.gemini_smart_model,
        "fast": cfg.gemini_fast_model,
        "stt": cfg.gemini_stt_model,
        "tts": cfg.gemini_tts_model,
    }
    matched = match_best_models(names, preferred=preferred)
    warnings: List[str] = []

    if matched["smart"]["is_fallback"]:
        warnings.append(
            f"偏好旗艦模型 {matched['smart']['preferred']} 尚未開通（gemini-4-argon 僅限開通付費帳單的專案），已自動配對 {matched['smart']['matched']}。"
        )
    elif not matched["smart"]["available"]:
        warnings.append("找不到可用的旗艦視覺規劃模型，請檢查帳單與地區權限。")

    if not matched["fast"]["available"]:
        warnings.append("找不到可用的高速視覺操作模型。")

    if not matched["live"]["available"]:
        warnings.append("找不到 Gemini 3.8 Live 即時語音模型，網頁即時通話可能無法使用，但樂鑫 BOX-3 閘道模式仍可用。")

    probes: List[ProbeResult] = []
    if run_live_probes:
        # 實測「最聰明模型」與「最順暢模型」（兩者去重以免重複計費）
        probe_targets: List[tuple[str, str]] = []
        seen_models: Set[str] = set()
        for role in ("smart", "fast"):
            m = matched[role]["matched"]
            if m and m not in seen_models:
                probe_targets.append((role, m))
                seen_models.add(m)

        for role, model_id in probe_targets:
            t0 = time.perf_counter()
            try:
                interaction = client.interactions.create(
                    model=model_id,
                    input="請只回覆兩個字：正常",
                )
                elapsed = int((time.perf_counter() - t0) * 1000)
                preview = (getattr(interaction, "output_text", None) or "").strip()[:60]
                probes.append(
                    ProbeResult(
                        model=model_id,
                        role=role,
                        ok=bool(preview),
                        latency_ms=elapsed,
                        reply_preview=preview,
                    )
                )
            except Exception as exc:
                elapsed = int((time.perf_counter() - t0) * 1000)
                err_msg = str(exc)
                probes.append(
                    ProbeResult(
                        model=model_id,
                        role=role,
                        ok=False,
                        latency_ms=elapsed,
                        error=err_msg,
                    )
                )
                if "billing" in err_msg.lower() or "free tier" in err_msg.lower() or "403" in err_msg:
                    warnings.append(
                        f"模型 {model_id} 需要開通 Google Cloud 付費帳單（Paid Tier）才能呼叫，請於 Google AI Studio 綁定帳單。"
                    )

    all_probes_ok = all(p.ok for p in probes) if probes else True
    key_ok = len(names) > 0 and all_probes_ok and bool(matched["fast"]["available"])
    summary = (
        f"驗證成功！看到 {len(names)} 個模型；"
        f"即時語音={matched['live']['matched'] or '無'}、"
        f"最聰明大腦={matched['smart']['matched'] or '無'}、"
        f"最順暢點擊={matched['fast']['matched'] or '無'}。"
        if key_ok
        else "金鑰已連通但部分目標模型測試未過，請看警告訊息調整模型或開通付費帳單。"
    )

    return VerificationReport(
        key_valid=key_ok,
        total_models_visible=len(names),
        recommended_models=matched,
        probes=probes,
        warnings=warnings,
        summary=summary,
    )


def main() -> int:
    cfg = AppConfig.from_env()
    key = sys.argv[1].strip() if len(sys.argv) > 1 else cfg.gemini_api_key
    if not key:
        print("請輸入你的 Google Gemini API Key（或先寫進 .env 的 GEMINI_API_KEY）：")
        key = input("> ").strip()
    report = verify_gemini_api_key(key, config=cfg, run_live_probes=True)
    print(json.dumps(report.to_dict(), ensure_ascii=False, indent=2))
    return 0 if report.key_valid else 1


if __name__ == "__main__":
    raise SystemExit(main())
