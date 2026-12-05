@echo off
chcp 65001 >nul
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -Command "$d = '%~dp0'.TrimEnd('\'); $b = Join-Path $d 'bridge'; [System.IO.Directory]::CreateDirectory($b) | Out-Null; [System.IO.File]::WriteAllText((Join-Path $b 'STOP'), (Get-Date).ToString('s')); Write-Host '已建立 bridge\STOP，背景自動駕駛將於目前步驟完成後安全停止！' -ForegroundColor Yellow"
pause
