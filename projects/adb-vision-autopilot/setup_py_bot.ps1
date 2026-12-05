# 《無盡冬日》Python 3.11 + scrcpy + PaddleOCR 高速自動化一鍵環境安裝與檢測腳本（PowerShell）
# 注意：路徑含 [Demo_Workspace] 方括號，全程使用 -LiteralPath 與 .NET API 防萬用字元錯誤

param(
    [switch]$RunBenchmark = $true,
    [switch]$EnforceResolution = $false
)

$ErrorActionPreference = 'Stop'
$ProjDir = $PSScriptRoot
if (-not $ProjDir) { $ProjDir = Split-Path -Parent $MyInvocation.MyCommand.Definition }
Set-Location -LiteralPath $ProjDir

Write-Host "=== [1/4] 檢查 Python 3.11 與 uv 工具鏈 ===" -ForegroundColor Cyan
$uvPath = "$env:USERPROFILE\.local\bin\uv.exe"
if (-not [System.IO.File]::Exists($uvPath)) {
    $uvCmd = Get-Command uv -ErrorAction SilentlyContinue
    if ($uvCmd) { $uvPath = $uvCmd.Source }
}

$venvDir = Join-Path $ProjDir ".venv"
$logsDir = Join-Path $ProjDir "logs"
if (-not [System.IO.Directory]::Exists($logsDir)) { [System.IO.Directory]::CreateDirectory($logsDir) | Out-Null }
try { Set-Content -LiteralPath $logsDir -Stream com.dropbox.ignored -Value 1 -ErrorAction SilentlyContinue } catch {}

$venvPy = Join-Path $venvDir "Scripts\python.exe"
if (-not [System.IO.File]::Exists($venvPy)) {
    if (-not [System.IO.Directory]::Exists($venvDir)) { [System.IO.Directory]::CreateDirectory($venvDir) | Out-Null }
    # 若專案位於 Dropbox 資料夾內，建立前先設定忽略同步避免檔案鎖定與上傳佔空間
    try { Set-Content -LiteralPath $venvDir -Stream com.dropbox.ignored -Value 1 -ErrorAction SilentlyContinue } catch {}
    if ([System.IO.File]::Exists($uvPath)) {
        & $uvPath python install 3.11
        & $uvPath venv --python 3.11 --seed $venvDir
    } else {
        & py -3.11 -m venv $venvDir
    }
}

Write-Host "=== [2/4] 安裝核心視覺、串流與本地離線 PaddleOCR 套件 ===" -ForegroundColor Cyan
$reqFile = Join-Path $ProjDir "requirements.txt"
if ([System.IO.File]::Exists($uvPath)) {
    & $uvPath pip install --python $venvPy -r $reqFile
    & $uvPath pip install --python $venvPy --no-deps "imgaug==0.4.0" "paddleocr==2.9.1"
} else {
    & $venvPy -m pip install -U pip
    & $venvPy -m pip install -r $reqFile
    & $venvPy -m pip install --no-deps "imgaug==0.4.0" "paddleocr==2.9.1"
}

Write-Host "=== [3/4] 檢查 scrcpy-server.jar ===" -ForegroundColor Cyan
$jarDir = Join-Path $ProjDir "vendor\scrcpy"
$jarPath = Join-Path $jarDir "scrcpy-server.jar"
if (-not [System.IO.Directory]::Exists($jarDir)) {
    [System.IO.Directory]::CreateDirectory($jarDir) | Out-Null
}
if (-not [System.IO.File]::Exists($jarPath)) {
    Write-Host "正在下載官方 scrcpy-server v2.7..."
    Invoke-WebRequest -Uri "https://github.com/Genymobile/scrcpy/releases/download/v2.7/scrcpy-server-v2.7" -OutFile $jarPath -UseBasicParsing
}

Write-Host "=== [4/4] 執行環境檢查與效能實測 ===" -ForegroundColor Cyan
if ($EnforceResolution) {
    & $venvPy -B -m wos_bot.env_check
    if ($RunBenchmark) { & $venvPy -B benchmark.py --enforce-resolution }
} else {
    & $venvPy -B -m wos_bot.env_check --keep-resolution
    if ($RunBenchmark) { & $venvPy -B benchmark.py }
}
