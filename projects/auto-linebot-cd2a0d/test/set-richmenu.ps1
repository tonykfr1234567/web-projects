# 一鍵更新 LINE 官方帳號「ROBOT SHOW」6 格圖文選單（零金鑰落地）
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$botDir = Split-Path -Parent $PSScriptRoot
$imgPath = Join-Path $botDir "richmenu-robot-show.jpg"
if (-not (Test-Path $imgPath)) { throw "找不到選單圖片：$imgPath" }

$sec = Read-Host -Prompt "請貼上 LINE_CHANNEL_ACCESS_TOKEN（輸入時隱藏）" -AsSecureString
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
try { $token = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr) }
finally { [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
if (-not $token) { throw "未輸入 Token，已取消。" }

$headers = @{ Authorization = "Bearer $token" }

Write-Host "[1/4] 檢查並清理舊的 API 圖文選單..." -ForegroundColor Cyan
$list = Invoke-RestMethod -Uri "https://api.line.me/v2/bot/richmenu/list" -Headers $headers -Method Get
foreach ($rm in $list.richmenus) {
  Write-Host ("  刪除舊選單: " + $rm.richMenuId + " (" + $rm.name + ")") -ForegroundColor Yellow
  Invoke-RestMethod -Uri ("https://api.line.me/v2/bot/richmenu/" + $rm.richMenuId) -Headers $headers -Method Delete | Out-Null
}

Write-Host "[2/4] 建立新版 6 格「ROBOT SHOW 全能主選單」..." -ForegroundColor Cyan
$menu = @{
  size        = @{ width = 2500; height = 1686 }
  selected    = $true
  name        = "ROBOT SHOW 全能主選單"
  chatBarText = "開啟主選單"
  areas       = @(
    @{ bounds = @{ x = 0;    y = 0;   width = 833; height = 843 }; action = @{ type = "message"; label = "有獎徵答";   text = "/有獎徵答" } },
    @{ bounds = @{ x = 833;  y = 0;   width = 834; height = 843 }; action = @{ type = "message"; label = "政府活動";   text = "/政府活動" } },
    @{ bounds = @{ x = 1667; y = 0;   width = 833; height = 843 }; action = @{ type = "message"; label = "防詐查詢";   text = "/防詐查詢" } },
    @{ bounds = @{ x = 0;    y = 843; width = 833; height = 843 }; action = @{ type = "message"; label = "查天氣";     text = "/查天氣" } },
    @{ bounds = @{ x = 833;  y = 843; width = 834; height = 843 }; action = @{ type = "message"; label = "熱門新聞";   text = "/熱門新聞" } },
    @{ bounds = @{ x = 1667; y = 843; width = 833; height = 843 }; action = @{ type = "message"; label = "提醒與行程"; text = "/提醒與行程" } }
  )
}
$jsonBytes = [System.Text.Encoding]::UTF8.GetBytes(($menu | ConvertTo-Json -Depth 6 -Compress))
$created = Invoke-RestMethod -Uri "https://api.line.me/v2/bot/richmenu" -Headers ($headers + @{ "Content-Type" = "application/json; charset=utf-8" }) -Method Post -Body $jsonBytes
$rmId = $created.richMenuId
Write-Host ("  建立成功，richMenuId = " + $rmId) -ForegroundColor Green

Write-Host "[3/4] 上傳 2500x1686 圖文選單圖片..." -ForegroundColor Cyan
$imgBytes = [System.IO.File]::ReadAllBytes($imgPath)
Invoke-RestMethod -Uri ("https://api-data.line.me/v2/bot/richmenu/$rmId/content") -Headers ($headers + @{ "Content-Type" = "image/jpeg" }) -Method Post -Body $imgBytes | Out-Null
Write-Host "  圖片上傳成功！" -ForegroundColor Green

Write-Host "[4/4] 設為全好友預設圖文選單..." -ForegroundColor Cyan
Invoke-RestMethod -Uri ("https://api.line.me/v2/bot/user/all/richmenu/$rmId") -Headers $headers -Method Post | Out-Null
Write-Host "✅ 全部完成！請在手機 LINE 重新進入「ROBOT SHOW」聊天室即可看到新版 6 格選單。" -ForegroundColor Green
