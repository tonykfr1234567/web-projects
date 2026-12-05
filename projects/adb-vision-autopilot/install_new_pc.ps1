# 《無盡冬日 Whiteout Survival》新電腦一鍵安裝與背景啟動總腳本
# 支援全新 Windows 11 電腦（自動尋找 MEmu、自動安裝 uv 與 Python 3.11、驗證範本與串流、啟動背景自動駕駛）

param(
    [ValidateSet("StartPy720x1280", "StartLegacy900x1600", "CheckOnly", "SwitchTo720x1280")]
    [string]$Mode = "StartPy720x1280",
    [string]$Serial = "127.0.0.1:21503"
)

$ErrorActionPreference = 'Stop'
$ProjDir = $PSScriptRoot
if (-not $ProjDir) { $ProjDir = (Get-Location).ProviderPath }
Set-Location -LiteralPath $ProjDir

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  無盡冬日 (Whiteout Survival) 新電腦一鍵安裝與環境準備" -ForegroundColor Cyan
Write-Host "  專案路徑：$ProjDir" -ForegroundColor Gray
Write-Host "============================================================" -ForegroundColor Cyan

# 1. 自動尋找逍遙模擬器（MEmu）安裝位置（支援 C/D/E/F 槽與系統登錄檔）
$adbCandidates = @(
    "D:\Program Files\Microvirt\MEmu\adb.exe",
    "C:\Program Files\Microvirt\MEmu\adb.exe",
    "C:\Program Files (x86)\Microvirt\MEmu\adb.exe",
    "E:\Program Files\Microvirt\MEmu\adb.exe",
    "F:\Program Files\Microvirt\MEmu\adb.exe"
)
foreach ($regKey in @(
    "HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\MEmu",
    "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\MEmu"
)) {
    try {
        if (Test-Path $regKey) {
            $loc = (Get-ItemProperty $regKey -ErrorAction SilentlyContinue).InstallLocation
            if ($loc) {
                $adbCandidates += (Join-Path $loc "MEmu\adb.exe")
                $adbCandidates += (Join-Path $loc "adb.exe")
            }
        }
    } catch {}
}

$adbExe = $adbCandidates | Where-Object { [System.IO.File]::Exists($_) } | Select-Object -First 1
if (-not $adbExe) {
    Write-Host "[錯誤] 找不到逍遙模擬器（MEmu）的 adb.exe！" -ForegroundColor Red
    Write-Host "請先安裝逍遙模擬器（MEmu），安裝完成後再重新雙擊 INSTALL.bat。" -ForegroundColor Yellow
    exit 1
}
$memuDir = Split-Path $adbExe
$memucExe = Join-Path $memuDir "memuc.exe"
Write-Host "[1/5] 已找到逍遙模擬器：$memuDir" -ForegroundColor Green

# 2. 自動安裝 uv 與獨立 Python 3.11 虛擬環境（新電腦不需預裝 Python）
Write-Host "[2/5] 檢查 Python 3.11 虛擬環境（.venv）..." -ForegroundColor Cyan
$venvPy = Join-Path $ProjDir ".venv\Scripts\python.exe"
$uvExe = "$env:USERPROFILE\.local\bin\uv.exe"
if (-not [System.IO.File]::Exists($uvExe)) {
    $uvCmd = Get-Command uv -ErrorAction SilentlyContinue
    if ($uvCmd) { $uvExe = $uvCmd.Source }
}

if (-not [System.IO.File]::Exists($venvPy)) {
    if (-not [System.IO.File]::Exists($uvExe)) {
        Write-Host "      新電腦尚未安裝 uv，正在自動下載安裝 uv 工具鏈..." -ForegroundColor Yellow
        powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://astral.sh/uv/install.ps1 | iex"
        if ([System.IO.File]::Exists("$env:USERPROFILE\.local\bin\uv.exe")) {
            $uvExe = "$env:USERPROFILE\.local\bin\uv.exe"
        }
    }
    Write-Host "      正在自動安裝獨立 Python 3.11 並建立 .venv..." -ForegroundColor Yellow
    $venvDir = Join-Path $ProjDir ".venv"
    if (-not [System.IO.Directory]::Exists($venvDir)) { [System.IO.Directory]::CreateDirectory($venvDir) | Out-Null }
    try { Set-Content -LiteralPath $venvDir -Stream com.dropbox.ignored -Value 1 -ErrorAction SilentlyContinue } catch {}
    & $uvExe python install 3.11
    & $uvExe venv --python 3.11 --seed $venvDir
}

Write-Host "[3/5] 安裝／確認核心視覺、串流與本地 PaddleOCR 套件..." -ForegroundColor Cyan
$reqFile = Join-Path $ProjDir "requirements.txt"
if ([System.IO.File]::Exists($uvExe)) {
    & $uvExe pip install --python $venvPy -r $reqFile
    & $uvExe pip install --python $venvPy --no-deps "imgaug==0.4.0" "paddleocr==2.9.1"
} else {
    & $venvPy -m pip install -r $reqFile
    & $venvPy -m pip install --no-deps "imgaug==0.4.0" "paddleocr==2.9.1"
}

# 3. 驗證遊戲圖片範本與 scrcpy-server.jar
Write-Host "[4/5] 驗證遊戲比對範本與 scrcpy-server.jar..." -ForegroundColor Cyan
& $venvPy -B (Join-Path $ProjDir "restore_templates.py") --dst $ProjDir

$jarDir = Join-Path $ProjDir "vendor\scrcpy"
$jarPath = Join-Path $jarDir "scrcpy-server.jar"
if (-not [System.IO.Directory]::Exists($jarDir)) {
    [System.IO.Directory]::CreateDirectory($jarDir) | Out-Null
}
if (-not [System.IO.File]::Exists($jarPath)) {
    Write-Host "      正在補齊官方 scrcpy-server v2.7..." -ForegroundColor Yellow
    Invoke-WebRequest -Uri "https://github.com/Genymobile/scrcpy/releases/download/v2.7/scrcpy-server-v2.7" -OutFile $jarPath -UseBasicParsing
}

# 確保模擬器已啟動
if ([System.IO.File]::Exists($memucExe)) {
    $psiCheck = New-Object System.Diagnostics.ProcessStartInfo($memucExe, "isvmrunning -i 0")
    $psiCheck.UseShellExecute = $false; $psiCheck.RedirectStandardOutput = $true; $psiCheck.CreateNoWindow = $true
    $pCheck = [System.Diagnostics.Process]::Start($psiCheck)
    $isRun = ""
    if ($pCheck.WaitForExit(10000)) { $isRun = $pCheck.StandardOutput.ReadToEnd() } else { try { $pCheck.Kill() } catch {} }
    if ($isRun -notmatch "Running") {
        Write-Host "      偵測到模擬器 #0 尚未開啟，正在啟動逍遙模擬器..." -ForegroundColor Yellow
        $psiStart = New-Object System.Diagnostics.ProcessStartInfo($memucExe, "start -i 0")
        $psiStart.UseShellExecute = $false; $psiStart.CreateNoWindow = $true
        [System.Diagnostics.Process]::Start($psiStart) | Out-Null
        Start-Sleep -Seconds 20
    }
}

# 4. 執行環境檢查並依模式啟動背景自動駕駛
Write-Host "[5/5] 執行模擬器連線與 scrcpy 視訊串流自檢..." -ForegroundColor Cyan
if ($Mode -in @("StartPy720x1280", "SwitchTo720x1280")) {
    & $venvPy -B -m wos_bot.env_check
} else {
    & $venvPy -B -m wos_bot.env_check --keep-resolution
}

if ($Mode -eq "StartPy720x1280") {
    & $venvPy -B (Join-Path $ProjDir "import_graph.py")
    & $venvPy -B (Join-Path $ProjDir "launch_control.py") --start --silent
    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Green
    Write-Host "  安裝與自檢全部完成！Python 3.11 + 30秒守護全天候自動駕駛已在背景啟動" -ForegroundColor Green
    Write-Host "  • 查看即時紀錄：打開 logs\ 資料夾最新的 YYYY-MM-DD.log" -ForegroundColor Gray
    Write-Host "  • 暫停背景掛機：雙擊 一鍵停止自動遊戲.bat 或 STOP_PY_BOT.bat" -ForegroundColor Gray
    Write-Host "============================================================" -ForegroundColor Green
} elseif ($Mode -eq "StartLegacy900x1600") {
    & $venvPy -B (Join-Path $ProjDir "start_autopilot_bg.py") --script autopilot.ps1 --dir $ProjDir --serial $Serial
    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Green
    Write-Host "  安裝與自檢全部完成！24/7 自動駕駛已在背景啟動（無視窗）" -ForegroundColor Green
    Write-Host "  • 查看即時紀錄：打開 logs\ 資料夾最新的 auto_*.md 或 日期.log" -ForegroundColor Gray
    Write-Host "  • 暫停背景掛機：雙擊 STOP_AUTOPILOT.bat" -ForegroundColor Gray
    Write-Host "============================================================" -ForegroundColor Green
}
