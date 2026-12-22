@echo off
title Start Hub - ESP32-S3-BOX-3 x Gemini iPhone Agent
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo [INFO] Virtual environment not found, running INSTALL.bat first...
    call INSTALL.bat
)

set "APP_PORT=8768"
if exist ".env" (
    for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
        if /i "%%A"=="SERVER_PORT" (
            if not "%%B"=="" set "APP_PORT=%%B"
        )
    )
)

for /f "tokens=5" %%a in ('netstat -aon ^| findstr :%APP_PORT% ^| findstr LISTENING 2^>nul') do taskkill /F /PID %%a >nul 2>&1

echo Starting ESP32-BOX-3 x Gemini iPhone Agent Hub (http://127.0.0.1:%APP_PORT%)...
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:%APP_PORT%"
".venv\Scripts\python.exe" -m uvicorn app.main:app --host 0.0.0.0 --port %APP_PORT%
pause
