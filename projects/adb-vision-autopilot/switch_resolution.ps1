# 一鍵切換逍遙模擬器（MEmu）解析度與 DPI 並重啟
# 用法：
#   切換為新架構標準（720x1280 / DPI 320）：.\switch_resolution.ps1 -Preset Py720x1280
#   切換回現有範本版（900x1600 / DPI 300）：.\switch_resolution.ps1 -Preset Legacy900x1600

param(
    [ValidateSet("Py720x1280", "Legacy900x1600")]
    [string]$Preset = "Py720x1280",
    [int]$VmIndex = 0
)

$ErrorActionPreference = 'Stop'
$memuc = @("D:\Program Files\Microvirt\MEmu\memuc.exe", "C:\Program Files\Microvirt\MEmu\memuc.exe", "E:\Program Files\Microvirt\MEmu\memuc.exe") |
    Where-Object { [System.IO.File]::Exists($_) } | Select-Object -First 1

if (-not $memuc) {
    Write-Host "找不到 memuc.exe，請確認逍遙模擬器已安裝。" -ForegroundColor Red
    exit 1
}

function Invoke-Memuc([string]$cmdArgs) {
    $psi = New-Object System.Diagnostics.ProcessStartInfo($memuc, $cmdArgs)
    $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true
    $p = [System.Diagnostics.Process]::Start($psi)
    if (-not $p.WaitForExit(20000)) { try { $p.Kill() } catch {}; throw "memuc 逾時: $cmdArgs" }
}

if ($Preset -eq "Py720x1280") {
    Write-Host "正在將 MEmu #$VmIndex 設定為手機直向 720x1280、DPI 320 並重新啟動..." -ForegroundColor Cyan
    Invoke-Memuc "setconfigex -i $VmIndex is_customed_resolution 1"
    Invoke-Memuc "setconfigex -i $VmIndex resolution_width 720"
    Invoke-Memuc "setconfigex -i $VmIndex resolution_height 1280"
    Invoke-Memuc "setconfigex -i $VmIndex vbox_dpi 320"
} else {
    Write-Host "正在將 MEmu #$VmIndex 設定回原掛機版 1600x900（直向遊戲 900x1600）、DPI 300 並重新啟動..." -ForegroundColor Cyan
    Invoke-Memuc "setconfigex -i $VmIndex is_customed_resolution 0"
    Invoke-Memuc "setconfigex -i $VmIndex resolution_width 1600"
    Invoke-Memuc "setconfigex -i $VmIndex resolution_height 900"
    Invoke-Memuc "setconfigex -i $VmIndex vbox_dpi 300"
}

Invoke-Memuc "reboot -i $VmIndex"
Write-Host "已送出重啟指令！約 20 秒後模擬器重開完成即可生效。" -ForegroundColor Green
