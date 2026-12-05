@echo off
chcp 65001 >nul
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install_new_pc.ps1" -Mode StartPy720x1280
pause
