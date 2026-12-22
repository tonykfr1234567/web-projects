@echo off
title Verify Gemini API Key - ESP32-S3-BOX-3 x Gemini iPhone Agent
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo [INFO] Virtual environment not found, running INSTALL.bat first...
    call INSTALL.bat
)

echo Verifying Gemini API Key and model availability...
".venv\Scripts\python.exe" -m app.gemini_verifier
pause
