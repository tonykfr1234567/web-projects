@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title 一鍵安裝：樂鑫 ESP32-S3-BOX-3 × Seeed XIAO × Gemini 三核 iPhone Agent

echo ====================================================================
echo   🦞 樂鑫 ESP32-S3-BOX-3 × Seeed XIAO × Gemini 三核 iPhone Agent
echo   一鍵環境檢查與安裝程式（免 Mac、免 iOS App）
echo ====================================================================
echo.

cd /d "%~dp0"

:: 1. 自動尋找真正可用的 Python 3（嚴格排除 WindowsApps 空殼捷徑）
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

echo [!] 尚未找到真正可用的 Python 3，正在自動透過 winget 安裝 Python 3.12...
winget install -e --id Python.Python.3.12 --accept-package-agreements --accept-source-agreements
if errorlevel 1 (
    echo [錯誤] 自動安裝 Python 失敗，請先安裝 Python 3.11 以上版本後重跑本程式：
    echo        https://www.python.org/downloads/
    pause
    exit /b 1
)
set "PY_EXE=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
if not exist "%PY_EXE%" set "PY_EXE=C:\Python312\python.exe"

:FOUND_PY
echo [OK] 找到可用 Python：%PY_EXE%
"%PY_EXE%" --version

:: 2. 建立獨立虛擬環境 .venv 並安裝最新版官方套件
if not exist ".venv\Scripts\python.exe" (
    echo.
    echo [步驟 1/4] 建立虛擬環境 .venv...
    "%PY_EXE%" -m venv .venv
    if errorlevel 1 (
        echo [錯誤] 建立虛擬環境失敗！
        pause
        exit /b 1
    )
)

echo.
echo [步驟 2/4] 安裝最新官方 google-genai 與中樞伺服器套件...
".venv\Scripts\python.exe" -m pip install --upgrade pip --quiet
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 (
    echo [錯誤] 安裝 Python 套件失敗，請檢查網路連線！
    pause
    exit /b 1
)

:: 3. 檢查並準備 .env 設定檔
echo.
echo [步驟 3/4] 準備本機 .env 設定檔...
if not exist ".env" (
    copy /Y ".env.example" ".env" >nul
    echo [OK] 已建立 .env（稍後打開網頁或跑 VERIFY_GEMINI_KEY.bat 即可填入 Gemini API Key）
) else (
    echo [OK] 已保留現有 .env 設定檔
)

:: 4. 檢查 ffmpeg 與 esp32agent（選配，BOX-3 播音與實機 XIAO 控手機需要）
echo.
echo [步驟 4/4] 檢查外部工具（ffmpeg 與 esp32agent）...
where ffmpeg >nul 2>&1
if errorlevel 1 (
    echo [提示] 尚未偵測到 ffmpeg，正在嘗試透過 winget 自動安裝（供 BOX-3 MP3 轉檔與截圖使用）...
    winget install -e --id Gyan.FFmpeg --accept-package-agreements --accept-source-agreements
) else (
    echo [OK] 已安裝 ffmpeg
)

where esp32agent >nul 2>&1
if errorlevel 1 (
    echo [提示] 尚未安裝 esp32agent（沒插 Seeed XIAO 硬體時會自動用模擬模式；硬體到貨後請執行 firmware_guides\flash_xiao_windows.ps1 安裝）
) else (
    echo [OK] 已安裝 esp32agent（可直連 Seeed XIAO ESP32S3）
)

echo.
echo ====================================================================
echo   ✅ 安裝完成！
echo   1. 執行 RUN_TESTS.bat         → 跑全套自動化架構驗證
echo   2. 執行 VERIFY_GEMINI_KEY.bat → 實測你的 Gemini API Key 與雙模型
echo   3. 執行 START.bat             → 啟動中樞並打開小龍蝦螢幕控制面板
echo ====================================================================
pause
