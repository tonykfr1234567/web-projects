@echo off
chcp 65001 >nul
python "%~dp0start_autopilot_bg.py" --script adb_bridge.ps1
