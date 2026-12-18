@echo off
chcp 65001 >nul
title 實測驗證 Gemini API Key 與雙模型匹配度
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo [提示] 請先雙擊 INSTALL.bat 完成安裝！
    pause
    exit /b 1
)

echo ====================================================================
echo   🧪 Gemini API Key 實測驗證器（檢查 Live + 最聰明 + 最順暢模型）
echo ====================================================================
".venv\Scripts\python.exe" -m app.gemini_verifier %*
echo.
pause
