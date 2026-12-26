@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title 光影導師 AI Camera Coach — 一鍵環境安裝與區網手機掃碼啟動器

echo ============================================================================
echo   光影導師 AI Camera Coach — 一鍵自動環境檢查、HTTPS 憑證簽發與啟動
echo ============================================================================
echo.

cd /d "%~dp0"
set "PY_EXE="

:: 1. 搜尋真正可用的 Python 3（排除 WindowsApps 商店空殼捷徑）
for %%P in (
    "C:\Python313\python.exe"
    "C:\Python312\python.exe"
    "C:\Python311\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python313\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python311\python.exe"
) do (
    if not defined PY_EXE (
        if exist "%%~P" (
            "%%~P" -c "import sys; assert sys.version_info >= (3,9)" >nul 2>nul
            if !ERRORLEVEL! EQU 0 set "PY_EXE=%%~P"
        )
    )
)

if not defined PY_EXE (
    for /f "delims=" %%F in ('where python 2^>nul') do (
        if not defined PY_EXE (
            echo "%%F" | findstr /i "WindowsApps" >nul
            if !ERRORLEVEL! NEQ 0 (
                "%%F" -c "import sys; assert sys.version_info >= (3,9)" >nul 2>nul
                if !ERRORLEVEL! EQU 0 set "PY_EXE=%%F"
            )
        )
    )
)

:: 2. 若電腦尚未安裝 Python 3，自動呼叫 winget 靜默安裝
if not defined PY_EXE (
    echo [自動安裝] 未偵測到可用的 Python 3，正在透過 winget 自動下載安裝 Python 3.12...
    winget install -e --id Python.Python.3.12 --accept-package-agreements --accept-source-agreements
    if exist "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" (
        set "PY_EXE=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
    )
)

if not defined PY_EXE (
    echo [錯誤] 無法自動定位 Python 3，請確認網路連線後重新執行本安裝檔。
    pause
    exit /b 1
)

echo [1/2] 已找到 Python 環境：%PY_EXE%
"%PY_EXE%" -c "import cryptography" >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [自動補齊] 正在安裝區網 HTTPS 自簽憑證所需套件 (cryptography)...
    "%PY_EXE%" -m pip install --quiet cryptography
)

echo [2/2] 正在啟動區網 HTTPS 相機伺服器並開啟手機掃碼連線頁...
echo.
"%PY_EXE%" "%~dp0tools\https_lan_server.py"
pause
