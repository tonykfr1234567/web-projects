@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
    echo [提示] 尚未建立 Python 3.11 虛擬環境，正在先執行環境安裝...
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup_py_bot.ps1" -RunBenchmark:$false
)
echo 正在開啟《無盡冬日》720x1280 模板框選截取工具...
".venv\Scripts\python.exe" -B "%~dp0template_tool.py" --from-live
if errorlevel 1 (
    echo.
    echo [錯誤] 啟動模板截取工具失敗，請確認逍遙模擬器已開啟且解析度為 720x1280！
    pause
)
