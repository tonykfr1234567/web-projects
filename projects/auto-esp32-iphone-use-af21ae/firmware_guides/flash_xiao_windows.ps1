# ==============================================================================
# Windows 輔助腳本：安裝 esp32agent（控制 Seeed XIAO ESP32S3）並引導燒錄韌體
# 官方來源：https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/cli/README.md
# ==============================================================================
$ErrorActionPreference = "Stop"

Write-Host "=== 步驟 1：檢查並安裝原專案官方 esp32agent（免 Mac、免 iOS App） ===" -ForegroundColor Cyan
if (-not (Get-Command esp32agent -ErrorAction SilentlyContinue)) {
    Write-Host "正在從原專案官方安裝腳本下載 esp32agent..." -ForegroundColor Yellow
    irm https://raw.githubusercontent.com/onehumanbeing/esp32-iphone-agent/main/cli/install/install.ps1 | iex
} else {
    Write-Host "[OK] 已安裝 esp32agent：" -ForegroundColor Green
    esp32agent version
}

Write-Host "`n=== 步驟 2：Seeed XIAO ESP32S3 燒錄方式（免裝複雜工具） ===" -ForegroundColor Cyan
Write-Host "1. 用 USB-C 線把 Seeed XIAO ESP32S3（一般版 8MB PSRAM）插到這台 Windows 電腦"
Write-Host "2. 用 Chrome 或 Edge 開啟原專案官方網頁燒錄器： https://manina.ai/install"
Write-Host "3. 燒完後把板子插進 iPhone（或開藍牙模式配對），3 分鐘內執行："
Write-Host "   esp32agent pair" -ForegroundColor Yellow
Write-Host "4. 讓板子連上家裡 2.4GHz Wi-Fi（讓畫面傳輸近乎零延遲且免耗手機行動數據）："
Write-Host "   esp32agent net join 你的WiFi名稱 你的WiFi密碼" -ForegroundColor Yellow
Write-Host "5. 在 iPhone 拉下控制中心 -> 螢幕鏡像輸出 -> 選 ESP32 Agent，並開啟設定 -> 輔助使用 -> 觸控 -> 輔助觸控"
Write-Host "6. 測試抓一張 iPhone 截圖確認通暢："
Write-Host "   esp32agent screenshot --output test_iphone.png" -ForegroundColor Yellow
