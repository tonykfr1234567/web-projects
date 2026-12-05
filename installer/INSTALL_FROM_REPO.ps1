[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
Write-Host "=== Web Projects Hub 一鍵檢查與本機預覽 ===" -ForegroundColor Cyan
$py = Get-Command python -ErrorAction SilentlyContinue
if ($py -and $py.Source -notlike "*WindowsApps*") {
    Write-Host "[1/2] 執行公開庫零洩漏安全自檢..." -ForegroundColor Yellow
    & $py.Source (Join-Path $repoRoot "scripts\security_audit.py")
} else {
    Write-Host "[提示] 尚未偵測到本機 Python，略過安全自檢腳本。" -ForegroundColor DarkYellow
}
Write-Host "[2/2] 內建網頁專案目錄：" -ForegroundColor Green
Get-ChildItem -LiteralPath (Join-Path $repoRoot "projects") -Directory | ForEach-Object {
    Write-Host "  - $($_.Name)  ($($_.FullName))"
}
Write-Host ""
Write-Host "提示：可直接開啟 projects\email-signature-previewer\index.html 或執行 projects\kids-101-offline-games\INSTALL.bat 立即試玩。"
