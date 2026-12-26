@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul

title AI 健身姿勢教練 PWA - 一鍵環境檢查與啟動工具

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

set "NO_PAUSE=0"
for %%A in (%*) do (
    if /I "%%~A"=="--no-browser" set "NO_PAUSE=1"
)

echo ======================================================================
echo   AI 健身姿勢教練 PWA — Windows 一鍵環境檢查與啟動工具
echo ======================================================================
echo.

set "PY_EXE="
set "PY_ARGS="

call :FindPython
if defined PY_EXE goto :LaunchApp

echo [提示] 尚未在電腦中偵測到可用的 Python 3 環境（已自動排除 WindowsApps 空殼捷徑）。
echo [動作] 正在透過 Windows 套件管理員（winget）自動下載並安裝 Python 3.12...
echo.

where winget >nul 2>&1
if errorlevel 1 (
    echo [錯誤] 此電腦未內建 winget 套件管理員，無法自動安裝 Python 3。
    echo        請前往 https://www.python.org/downloads/ 下載安裝 Python 3.12（勾選 Add Python to PATH）後再雙擊本檔案。
    if "%NO_PAUSE%"=="0" pause
    exit /b 1
)

winget install -e --id Python.Python.3.12 --accept-package-agreements --accept-source-agreements
if errorlevel 1 (
    echo.
    echo [警告] winget 回傳非零狀態碼，正在重新掃描是否已完成安裝...
)

call :FindPython
if defined PY_EXE goto :LaunchApp

echo.
echo [錯誤] 自動安裝完成後仍未能定位 Python 3 執行檔。
echo        請關閉本視窗後重新雙擊 INSTALL.bat，或確認 Python 3.12 是否安裝成功。
if "%NO_PAUSE%"=="0" pause
exit /b 1

:LaunchApp
echo [就緒] 已找到可用的 Python 3 環境：%PY_EXE% %PY_ARGS%
echo [啟動] 正在啟動本機健身姿勢教練網頁伺服器...
echo.
cd /d "%ROOT_DIR%"
"%PY_EXE%" %PY_ARGS% "%ROOT_DIR%\installer\launch_server.py" %*
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
    echo.
    echo [異常] 伺服器結束代碼：%EXIT_CODE%
    if "%NO_PAUSE%"=="0" pause
)
exit /b %EXIT_CODE%

:FindPython
REM 1. 優先檢查 PATH 中的 python（排除 WindowsApps 空殼捷徑）
for /f "delims=" %%P in ('where python 2^>nul') do (
    if not defined PY_EXE (
        call :VerifyPythonCandidate "%%~fP" ""
    )
)
if defined PY_EXE exit /b 0

REM 2. 檢查 Windows Python Launcher (py -3)
where py >nul 2>&1
if not errorlevel 1 (
    call :VerifyPythonCandidate "py" "-3"
)
if defined PY_EXE exit /b 0

REM 3. 檢查使用者目錄 %LOCALAPPDATA%\Programs\Python\Python3*\python.exe
if exist "%LOCALAPPDATA%\Programs\Python" (
    for /f "delims=" %%D in ('dir /b /ad /o-n "%LOCALAPPDATA%\Programs\Python\Python3*" 2^>nul') do (
        if not defined PY_EXE (
            if exist "%LOCALAPPDATA%\Programs\Python\%%D\python.exe" (
                call :VerifyPythonCandidate "%LOCALAPPDATA%\Programs\Python\%%D\python.exe" ""
            )
        )
    )
)
if defined PY_EXE exit /b 0

REM 4. 檢查系統目錄 C:\Python3*\python.exe 與 %ProgramFiles%\Python3*\python.exe
for /f "delims=" %%D in ('dir /b /ad /o-n "C:\Python3*" 2^>nul') do (
    if not defined PY_EXE (
        if exist "C:\%%D\python.exe" (
            call :VerifyPythonCandidate "C:\%%D\python.exe" ""
        )
    )
)
if defined PY_EXE exit /b 0

if exist "%ProgramFiles%" (
    for /f "delims=" %%D in ('dir /b /ad /o-n "%ProgramFiles%\Python3*" 2^>nul') do (
        if not defined PY_EXE (
            if exist "%ProgramFiles%\%%D\python.exe" (
                call :VerifyPythonCandidate "%ProgramFiles%\%%D\python.exe" ""
            )
        )
    )
)
exit /b 0

:VerifyPythonCandidate
set "CAND_EXE=%~1"
set "CAND_ARG=%~2"
echo "%CAND_EXE%" | findstr /I "WindowsApps" >nul 2>&1
if not errorlevel 1 exit /b 1

if "%CAND_ARG%"=="" (
    "%CAND_EXE%" -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 7) and 'windowsapps' not in sys.executable.lower() else 1)" >nul 2>&1
) else (
    "%CAND_EXE%" %CAND_ARG% -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 7) and 'windowsapps' not in sys.executable.lower() else 1)" >nul 2>&1
)
if not errorlevel 1 (
    set "PY_EXE=%CAND_EXE%"
    set "PY_ARGS=%CAND_ARG%"
    exit /b 0
)
exit /b 1
