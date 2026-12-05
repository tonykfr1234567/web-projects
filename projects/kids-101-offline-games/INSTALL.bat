@echo off
chcp 65001 >nul
title 歡樂百款兒童離線遊戲島 - 一鍵安裝與啟動
cd /d "%~dp0"
echo ==========================================================
echo   🏰 歡樂百款兒童離線遊戲島（100款全離線繁體中文語音版）
echo   免裝任何額外軟體・免建帳號・自動記住玩到第幾關！
echo ==========================================================
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0啟動離線遊戲伺服器.ps1"
if errorlevel 1 (
  echo 正在直接開啟離線網頁版 index.html ...
  start "" "%~dp0index.html"
)
