@echo off
chcp 65001 >nul
title 執行自動化架構驗證測試（pytest）
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo [提示] 請先雙擊 INSTALL.bat 完成安裝！
    pause
    exit /b 1
)

".venv\Scripts\python.exe" -m pytest -v
echo.
pause
