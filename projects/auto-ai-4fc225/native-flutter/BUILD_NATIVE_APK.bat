@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title 光影導師 Native Pro — Android 原生硬體控參 APK 一鍵建置工具

echo ============================================================================
echo   光影導師 AI Camera Coach — Flutter / Android Camera2 原生 APK 建置器
echo ============================================================================
echo.

cd /d "%~dp0"

where flutter >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [提醒] 系統 PATH 尚未偵測到 Flutter SDK。
    echo.
    echo 若要在本機編譯 Android 原生硬體控參 APK，請先執行：
    echo   winget install -e --id Google.Flutter
    echo 安裝並設定 Android SDK 後，再次雙擊本腳本即可自動產出 app-release.apk。
    echo.
    echo [提示] 你現在可先回上一層目錄雙擊 INSTALL.bat，立即啟動免安裝跨平台 PWA 版（iPhone 與 Android 掃碼即拍）！
    pause
    exit /b 1
)

echo [1/3] 正在同步 Flutter 相依套件...
call flutter pub get
if %ERRORLEVEL% NEQ 0 (
    echo [錯誤] flutter pub get 失敗，請檢查網路連線。
    pause
    exit /b 1
)

echo [2/3] 正在檢查平台專案骨架...
if not exist "android\gradlew.bat" (
    echo 首次初始化平台原生專案骨架並掛載 Camera2 / AVFoundation 硬體通道...
    call flutter create --platforms=android,ios .
)

echo [3/3] 正在建置 Android Release APK...
call flutter build apk --release
if %ERRORLEVEL% NEQ 0 (
    echo [重試] 首次建置未通過，正在自動重試一次...
    call flutter clean
    call flutter pub get
    call flutter build apk --release
)

if %ERRORLEVEL% EQU 0 (
    echo.
    echo [完成] 原生 APK 建置成功！檔案位於：
    echo   build\app\outputs\flutter-apk\app-release.apk
) else (
    echo.
    echo [失敗] APK 建置未通過，請確認 Android SDK 與 JDK 17 已完成授權 (flutter doctor --android-licenses)。
)
pause
