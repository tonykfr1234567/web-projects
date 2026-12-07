#!/usr/bin/env python3
"""
Google Flow Music（Lyria 3.5）一鍵原聲背景音樂產生腳本
供日後設定 GEMINI_API_KEY 後，直接呼叫 Google 官方最新 Lyria 音樂模型，
為 #102 拍拍魔法烤雞王（SLAP COOK CHICKEN 3D）生成高音質立體聲 MP3 並存至 assets/flow_kitchen_bgm.mp3。

使用方式：
  1. 安裝官方 SDK：pip install -U google-genai
  2. 設定環境變數：set GEMINI_API_KEY=你的金鑰
  3. 執行腳本：python tools/generate_google_flow_music.py
  4. 也可直接前往 Google Flow Music 網頁版（https://labs.google/fx），
     貼上下方 PROMPT 生成並下載 MP3，再於遊戲右上角點「匯入音樂」即時套用！
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

PROMPT = (
    "Upbeat joyful Pixar-style sunlit kitchen groove, warm Rhodes maj9 chords, "
    "playful wooden marimba melody, bouncy funky slap bass, soft crisp finger snaps "
    "and airy shaker swing at 122 BPM in F major. Kid-friendly, sparkling, cozy, "
    "seamless loop feel, full verse pre-chorus chorus bridge structure, "
    "48kHz warm stereo mix, no harsh highs, purely instrumental."
)

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "assets" / "flow_kitchen_bgm.mp3"


def main() -> int:
    api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not api_key:
        print("尚未設定 GEMINI_API_KEY 或 GOOGLE_API_KEY 環境變數。")
        print("你可以：")
        print("  1) 設定 GEMINI_API_KEY 後重新執行本腳本；或")
        print("  2) 打開 Google Flow Music 網頁，貼上以下提示詞下載 MP3，並在遊戲內點「匯入音樂」：")
        print("\n--- 建議提示詞 ---")
        print(PROMPT)
        return 1

    try:
        from google import genai
        from google.genai import types
    except ImportError:
        print("尚未安裝 google-genai，請先執行：pip install -U google-genai")
        return 1

    client = genai.Client(api_key=api_key)
    print("正在呼叫 Google Lyria 3.5（Google Flow Music 同源引擎）生成音樂…")
    response = client.models.generate_content(
        model="lyria-3.5",
        contents=PROMPT,
        config=types.GenerateContentConfig(
            response_modalities=["AUDIO"],
        ),
    )

    audio_bytes = None
    for cand in getattr(response, "candidates", []) or []:
        content = getattr(cand, "content", None)
        for part in getattr(content, "parts", []) or []:
            inline = getattr(part, "inline_data", None)
            if inline and getattr(inline, "data", None):
                audio_bytes = inline.data
                break
        if audio_bytes:
            break

    if not audio_bytes:
        print("模型未回傳音訊資料，請確認帳號權限或改用 Google Flow Music 網頁下載 MP3。")
        return 2

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_bytes(audio_bytes)
    print(f"已成功儲存 Google Flow Music 原聲：{OUT_PATH}（{len(audio_bytes):,} bytes）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
