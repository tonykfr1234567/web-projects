# 歡樂百款兒童離線遊戲島 — Windows 零相依性本機啟動與打包腳本
param(
  [switch]$BuildZipOnly
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  🏰 歡樂百款兒童離線遊戲島（幼稚園～國小六年級）" -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. 檢查 Windows 繁體中文離線語音引擎
try {
  Add-Type -AssemblyName System.Speech -ErrorAction SilentlyContinue
  $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $twVoices = $synth.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like "zh-TW*" }
  if ($twVoices.Count -gt 0) {
    Write-Host "[語音檢查] 已偵測到本機臺灣繁體中文離線語音：$($twVoices[0].VoiceInfo.Name)" -ForegroundColor Green
  } else {
    Write-Host "[語音提醒] 未偵測到本機 zh-TW 離線語音包，瀏覽器將優先使用內建線上/系統中文語音。" -ForegroundColor Yellow
    Write-Host "           若完全斷網仍需語音，可至 Windows 設定 -> 時間與語言 -> 語音 -> 新增「中文(台灣)」語音。" -ForegroundColor Yellow
  }
} catch {
  Write-Host "[語音檢查] 瀏覽器將自動呼叫 Web Speech API 繁體中文語音。" -ForegroundColor Green
}

# 2. 自動產生最新可上傳 Cloudflare Pages / Google Drive 的乾淨壓縮包
$CleanZipPath = Join-Path $Root "kids-100-games-cloudflare.zip"
if (Test-Path $CleanZipPath) { Remove-Item $CleanZipPath -Force }

$TempStage = Join-Path $env:TEMP ("kids100_stage_" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $TempStage | Out-Null

$IncludeItems = @("index.html", "manifest.json", "sw.js", "_headers", "assets", "css", "js")
foreach ($item in $IncludeItems) {
  $src = Join-Path $Root $item
  if (Test-Path $src) {
    Copy-Item -Path $src -Destination $TempStage -Recurse -Force
  }
}
Compress-Archive -Path (Join-Path $TempStage "*") -DestinationPath $CleanZipPath -Force
Remove-Item -Path $TempStage -Recurse -Force
Write-Host "[打包完成] 已自動建立 Cloudflare Pages 一鍵上傳包：$CleanZipPath" -ForegroundColor Green

if ($BuildZipOnly) {
  exit 0
}

# 3. 啟動內建輕量離線網頁伺服器（免裝 Python / Node，任何 Windows 電腦都能跑！）
$Port = 8899
$Listener = New-Object System.Net.HttpListener
$Url = "http://localhost:$Port/"
try {
  $Listener.Prefixes.Add($Url)
  $Listener.Start()
} catch {
  Write-Host "[直接開啟] 連接埠 $Port 已被使用或不支援，直接以瀏覽器打開離線 index.html！" -ForegroundColor Yellow
  Start-Process (Join-Path $Root "index.html")
  exit 0
}

Write-Host "[啟動成功] 離線遊戲樂園已在 $Url 啟動！正在幫小朋友打開瀏覽器..." -ForegroundColor Green
Write-Host "           （遊戲關卡會自動記憶！關閉此視窗即可停止本機伺服器，或直接雙擊 index.html 也能離線玩！）" -ForegroundColor Cyan
Start-Process $Url

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".ico"  = "image/x-icon"
}

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $ReqPath = $Context.Request.Url.LocalPath.TrimStart('/')
    if ([string]::IsNullOrWhiteSpace($ReqPath)) { $ReqPath = "index.html" }
    $FilePath = Join-Path $Root ($ReqPath -replace '/', '\')

    if (Test-Path $FilePath -PathType Leaf) {
      $Ext = [System.IO.Path]::GetExtension($FilePath).ToLower()
      $Context.Response.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
      $Bytes = [System.IO.File]::ReadAllBytes($FilePath)
      $Context.Response.ContentLength64 = $Bytes.Length
      $Context.Response.StatusCode = 200
      $Context.Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
    } else {
      $Context.Response.StatusCode = 404
    }
    $Context.Response.OutputStream.Close()
  }
} finally {
  $Listener.Stop()
}
