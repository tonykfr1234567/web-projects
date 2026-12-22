@echo off
chcp 65001 >nul
echo ====================================================================
echo   ESP32-S3-BOX-3B x Seeed XIAO x Gemini 三核 iPhone Agent
echo   全六大場景實機情境模擬與 A/B 優化基準壓測（唯讀原專案，零污染）
echo ====================================================================
"%USERPROFILE%\.gemini\antigravity\scratch\esp32-box3-iphone-agent\.venv\Scripts\python.exe" -u "%~dp0run_benchmarks.py"
if errorlevel 1 (
    echo [ERROR] 壓測腳本執行失敗！
    exit /b 1
)
echo [OK] 全部實測完成，結果已寫入 benchmark_results.json
