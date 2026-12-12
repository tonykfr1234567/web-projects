# LINE Bot 一鍵測試腳本（零金鑰落地：僅於行程記憶體內使用，絕不寫入檔案或印出）
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$botDir = Split-Path -Parent $PSScriptRoot
Set-Location $botDir

function Read-PlainSecret([string]$prompt) {
  $sec = Read-Host -Prompt $prompt -AsSecureString
  $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try { return [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr) }
  finally { [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

Write-Host "=== [1/2] LINE Messaging API Webhook Test 端點測試 ===" -ForegroundColor Cyan
$lineToken = Read-PlainSecret "請貼上 LINE_CHANNEL_ACCESS_TOKEN（輸入時隱藏，直接 Enter 可略過此步）"
if ($lineToken) {
  $headers = @{
    Authorization  = "Bearer $lineToken"
    "Content-Type" = "application/json"
  }
  $testBody = @{ endpoint = "https://line-game-solver-bot.your-account.workers.dev/webhook" } | ConvertTo-Json
  try {
    $res = Invoke-RestMethod -Uri "https://api.line.me/v2/bot/channel/webhook/test" -Method Post -Headers $headers -Body $testBody
    Write-Host ("Webhook Test 結果: " + ($res | ConvertTo-Json -Compress)) -ForegroundColor Green
  } catch {
    Write-Host ("Webhook Test 失敗: " + $_.Exception.Message) -ForegroundColor Red
  }
} else {
  Write-Host "已略過 Webhook Test 端點測試。" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "=== [2/2] 本機模擬 LINE（文字題 + 圖片題 quiz.png + /model）===" -ForegroundColor Cyan
$geminiKey = Read-PlainSecret "請貼上 Default Gemini Project 的 GEMINI_API_KEY（輸入時隱藏）"
if (-not $geminiKey) {
  Write-Host "未輸入 GEMINI_API_KEY，結束測試。" -ForegroundColor Yellow
  exit 0
}

$logFile = Join-Path $env:TEMP ("mock-line-" + [guid]::NewGuid().ToString("N") + ".log")
$mockSecret = "local-test-secret-" + [guid]::NewGuid().ToString("N")
$env:MOCK_LINE_LOG = $logFile
$env:LINE_CHANNEL_SECRET = $mockSecret

$mockProc = $null
$devProc = $null
try {
  $mockProc = Start-Process -FilePath "node" -ArgumentList "test/mock-line.mjs" -WorkingDirectory $botDir -PassThru -WindowStyle Hidden
  Start-Sleep -Seconds 1

  $wranglerArgs = @(
    "wrangler", "dev", "--port", "8787",
    "--var", "LINE_API_BASE:http://127.0.0.1:9999",
    "--var", "LINE_DATA_BASE:http://127.0.0.1:9999",
    "--var", "LINE_CHANNEL_SECRET:$mockSecret",
    "--var", "LINE_CHANNEL_ACCESS_TOKEN:mock-token",
    "--var", "GEMINI_API_KEY:$geminiKey"
  )
  $devProc = Start-Process -FilePath "npx.cmd" -ArgumentList $wranglerArgs -WorkingDirectory $botDir -PassThru -WindowStyle Hidden

  Write-Host "等待本機 wrangler dev 啟動..."
  $ready = $false
  for ($i = 0; $i -lt 30; $i++) {
    try {
      $ping = Invoke-WebRequest -Uri "http://127.0.0.1:8787/" -UseBasicParsing -TimeoutSec 2
      if ($ping.StatusCode -eq 200) { $ready = $true; break }
    } catch {}
    Start-Sleep -Seconds 1
  }
  if (-not $ready) { throw "wrangler dev 未在 30 秒內啟動完成" }

  function Wait-Reply([int]$prevCount, [int]$timeoutSec = 90) {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    while ($sw.Elapsed.TotalSeconds -lt $timeoutSec) {
      if (Test-Path $logFile) {
        $lines = Get-Content $logFile -Encoding UTF8 | Where-Object { $_ -match '"/v2/bot/message/(reply|push)"' }
        if ($lines.Count -gt $prevCount) { return $lines }
      }
      Start-Sleep -Seconds 2
    }
    return @()
  }

  Write-Host "`n[測試 1] 傳送文字題（含即時查證需求）..." -ForegroundColor Cyan
  node test/send.mjs http://127.0.0.1:8787 text "台灣目前的反詐騙專線號碼是多少？另外如果收到自稱監理站罰單過期的簡訊網址寫監理站.cc，是真的嗎？"
  $replies1 = Wait-Reply 0 90
  if ($replies1.Count -gt 0) {
    $j1 = $replies1[-1] | ConvertFrom-Json
    $msg1 = $j1.body.messages[-1]
    Write-Host "文字題回覆預覽（前 400 字）：" -ForegroundColor Green
    Write-Host ($msg1.text.Substring(0, [Math]::Min(400, $msg1.text.Length)))
    Write-Host ("包含參考來源(🔗)：" + ($msg1.text -match "🔗 參考來源")) -ForegroundColor Yellow
    Write-Host ("Quick Reply 按鈕數：" + ($msg1.quickReply.items.Count)) -ForegroundColor Yellow
    if ($msg1.quickReply.items) {
      Write-Host ("按鈕文字：" + (($msg1.quickReply.items | ForEach-Object { $_.action.label }) -join " | "))
    }
  } else {
    Write-Host "文字題等待逾時，未收到回覆。" -ForegroundColor Red
  }

  Write-Host "`n[測試 2] 查詢使用的模型 (/model)..." -ForegroundColor Cyan
  $cntBeforeModel = $replies1.Count
  node test/send.mjs http://127.0.0.1:8787 text "/model"
  $repliesM = Wait-Reply $cntBeforeModel 30
  if ($repliesM.Count -gt $cntBeforeModel) {
    $jm = $repliesM[-1] | ConvertFrom-Json
    Write-Host ("模型回報：" + $jm.body.messages[0].text) -ForegroundColor Green
  }

  Write-Host "`n[測試 3] 傳送圖片題 (quiz.png)..." -ForegroundColor Cyan
  $cntBeforeImg = $repliesM.Count
  node test/send.mjs http://127.0.0.1:8787 image quiz
  $replies2 = Wait-Reply $cntBeforeImg 120
  if ($replies2.Count -gt $cntBeforeImg) {
    $j2 = $replies2[-1] | ConvertFrom-Json
    $msg2 = $j2.body.messages[-1]
    Write-Host "圖片題回覆預覽（前 400 字）：" -ForegroundColor Green
    Write-Host ($msg2.text.Substring(0, [Math]::Min(400, $msg2.text.Length)))
    Write-Host ("包含參考來源(🔗)：" + ($msg2.text -match "🔗 參考來源")) -ForegroundColor Yellow
    Write-Host ("Quick Reply 按鈕數：" + ($msg2.quickReply.items.Count)) -ForegroundColor Yellow
    if ($msg2.quickReply.items) {
      Write-Host ("按鈕文字：" + (($msg2.quickReply.items | ForEach-Object { $_.action.label }) -join " | "))
    }
  } else {
    Write-Host "圖片題等待逾時，未收到回覆。" -ForegroundColor Red
  }
} finally {
  if ($devProc -and -not $devProc.HasExited) { Stop-Process -Id $devProc.Id -Force -ErrorAction SilentlyContinue }
  if ($mockProc -and -not $mockProc.HasExited) { Stop-Process -Id $mockProc.Id -Force -ErrorAction SilentlyContinue }
  if (Test-Path $logFile) { Remove-Item $logFile -Force -ErrorAction SilentlyContinue }
  Remove-Item Env:LINE_CHANNEL_SECRET -ErrorAction SilentlyContinue
  Remove-Item Env:MOCK_LINE_LOG -ErrorAction SilentlyContinue
}
