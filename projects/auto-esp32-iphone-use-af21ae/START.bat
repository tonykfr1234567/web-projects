@echo off
chcp 65001 >nul
title 啟動中樞：樂鑫 ESP32-S3-BOX-3 × Gemini 三核 iPhone Agent
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo [提示] 尚未初始化環境，先自動執行 INSTALL.bat...
    call INSTALL.bat
)

set "APP_PORT=8765"
if exist ".env" (
    for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
        if /i "%%A"=="SERVER_PORT" (
            if not "%%B"=="" set "APP_PORT=%%B"
        )
    )
)

echo 正在啟動小龍蝦 × 樂鑫 BOX-3 × Gemini 三核中樞伺服器（http://127.0.0.1:%APP_PORT%）...
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:%APP_PORT%"
".venv\Scripts\python.exe" -m uvicorn app.main:app --host 0.0.0.0 --port %APP_PORT%
pause
