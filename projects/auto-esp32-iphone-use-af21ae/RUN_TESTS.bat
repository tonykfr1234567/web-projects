@echo off
title Run Tests - ESP32-S3-BOX-3 x Gemini iPhone Agent
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo [INFO] Virtual environment not found, running INSTALL.bat first...
    call INSTALL.bat
)

echo Running full architecture validation tests...
".venv\Scripts\python.exe" -m pytest -v tests\test_architecture_validation.py
pause
