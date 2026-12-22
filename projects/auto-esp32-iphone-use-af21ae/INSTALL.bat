@echo off
setlocal enabledelayedexpansion
title ESP32-S3-BOX-3 x Seeed XIAO x Gemini iPhone Agent - Installer

echo ====================================================================
echo   ESP32-S3-BOX-3 x Seeed XIAO x Gemini iPhone Agent
echo   One-Click Installer (No Mac, No iOS App required)
echo ====================================================================
echo.

cd /d "%~dp0"

set "PY_EXE="
for %%P in (
    "C:\Python313\python.exe"
    "C:\Python312\python.exe"
    "C:\Python311\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python313\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python311\python.exe"
) do (
    if exist "%%~P" (
        set "PY_EXE=%%~P"
        goto :FOUND_PY
    )
)

for /f "delims=" %%I in ('where python 2^>nul') do (
    echo %%I | findstr /I "WindowsApps" >nul
    if errorlevel 1 (
        "%%I" --version >nul 2>&1
        if not errorlevel 1 (
            set "PY_EXE=%%I"
            goto :FOUND_PY
        )
    )
)

echo [!] Python 3 not found. Installing Python 3.12 via winget...
winget install -e --id Python.Python.3.12 --accept-package-agreements --accept-source-agreements
if errorlevel 1 (
    echo [ERROR] Auto-install Python failed. Please install Python 3.11+ manually:
    echo         https://www.python.org/downloads/
    pause
    exit /b 1
)
set "PY_EXE=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
if not exist "%PY_EXE%" set "PY_EXE=C:\Python312\python.exe"

:FOUND_PY
echo [OK] Found Python: %PY_EXE%
"%PY_EXE%" --version

if not exist ".venv\Scripts\python.exe" (
    echo.
    echo [Step 1/4] Creating virtual environment .venv...
    "%PY_EXE%" -m venv .venv
    if errorlevel 1 (
        echo [ERROR] Failed to create .venv!
        pause
        exit /b 1
    )
)

echo.
echo [Step 2/4] Installing google-genai, FastAPI, pypinyin and dependencies...
".venv\Scripts\python.exe" -m pip install --upgrade pip --quiet
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 (
    echo [ERROR] pip install failed. Please check your network connection.
    pause
    exit /b 1
)

echo.
echo [Step 3/4] Preparing .env configuration file...
if not exist ".env" (
    copy /Y ".env.example" ".env" >nul
    echo [OK] Created .env (open Web UI or run VERIFY_GEMINI_KEY.bat to set API key)
) else (
    echo [OK] Kept existing .env
)

echo.
echo [Step 4/4] Checking external tools (ffmpeg and esp32agent)...
where ffmpeg >nul 2>&1
if errorlevel 1 (
    echo [INFO] ffmpeg not found. Trying winget install...
    winget install -e --id Gyan.FFmpeg --accept-package-agreements --accept-source-agreements
) else (
    echo [OK] ffmpeg is installed
)

where esp32agent >nul 2>&1
if errorlevel 1 (
    echo [INFO] esp32agent not found (Mock mode works without hardware; run firmware_guides\flash_xiao_windows.ps1 when hardware arrives)
) else (
    echo [OK] esp32agent is installed
)

echo.
echo ====================================================================
echo   Installation Complete!
echo   1. RUN_TESTS.bat         - Run full architecture validation tests
echo   2. VERIFY_GEMINI_KEY.bat - Verify your Gemini API Key
echo   3. START.bat             - Start Hub server and open Web UI
echo ====================================================================
pause
