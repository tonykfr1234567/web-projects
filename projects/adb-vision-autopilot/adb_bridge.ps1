# adb_bridge.ps1 - ADB bridge for MEmu <-> Claude (ASCII only on purpose)
# Watches bridge\cmd.json, runs adb with the given args, writes bridge\result.json.
param(
  [string]$Dir = $PSScriptRoot,
  [string]$Serial = "127.0.0.1:21503"
)
$bridge = Join-Path $Dir "bridge"
foreach ($sub in @($bridge, (Join-Path $Dir "screens"), (Join-Path $Dir "logs"))) {
  [System.IO.Directory]::CreateDirectory($sub) | Out-Null
}

$cands = @("D:\Program Files\Microvirt\MEmu\adb.exe", "C:\Program Files\Microvirt\MEmu\adb.exe")
$adb = $cands | Where-Object { [System.IO.File]::Exists($_) } | Select-Object -First 1
if (-not $adb) { $c = Get-Command adb -ErrorAction SilentlyContinue; if ($c) { $adb = $c.Source } }
if (-not $adb) { Write-Host "adb.exe not found"; Read-Host "Press Enter to exit"; exit 1 }
Write-Host "adb = $adb"
& $adb connect $Serial | Out-Host
& $adb devices | Out-Host
Write-Host "Bridge running. Keep this window open. Ctrl+C to stop."

$cmdFile = Join-Path $bridge "cmd.json"
$resFile = Join-Path $bridge "result.json"
$aliveFile = Join-Path $bridge "alive.txt"
while ($true) {
  [System.IO.File]::WriteAllText($aliveFile, (Get-Date).ToString("s"))
  $txtFile = Join-Path $bridge "cmd.txt"
  if ([System.IO.File]::Exists($txtFile)) {
    $lines = @()
    try {
      $lines = [System.IO.File]::ReadAllLines($txtFile)
      Remove-Item -LiteralPath $txtFile -Force -ErrorAction SilentlyContinue
    } catch { [System.IO.File]::WriteAllText((Join-Path $bridge "error.txt"), $_.ToString()); $lines = @() }
    $id = ""; $log = ""
    foreach ($raw in $lines) {
      $line = $raw.Trim()
      if ($line -eq "") { continue }
      $parts = @($line -split '\s+')
      if ($id -eq "") { $id = $parts[0]; $parts = @($parts | Select-Object -Skip 1); if ($parts.Count -eq 0) { continue } }
      if ($parts[0] -eq "__autopilot") {
        $psiAp = New-Object System.Diagnostics.ProcessStartInfo("powershell.exe", ('-NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $Dir "autopilot.ps1") + '"'))
        $psiAp.UseShellExecute = $false; $psiAp.CreateNoWindow = $true; $psiAp.WorkingDirectory = $Dir
        [System.Diagnostics.Process]::Start($psiAp) | Out-Null
        $log += "autopilot started`r`n"; continue
      }
      if ($parts[0] -eq "sleep") { Start-Sleep -Milliseconds ([int]$parts[1]); continue }
      if ($parts[0] -eq "__shot") {
        & $adb -s $Serial shell screencap -p /sdcard/_cc.png | Out-Null
        $dst = if ($parts.Count -ge 2) { Join-Path $Dir $parts[1] } else { Join-Path $bridge "screen.png" }
        [System.IO.Directory]::CreateDirectory((Split-Path $dst)) | Out-Null
        $log += (& $adb -s $Serial pull /sdcard/_cc.png $dst 2>&1 | Out-String)
      } else {
        $log += ("> " + ($parts -join " ") + "`r`n") + (& $adb -s $Serial @parts 2>&1 | Out-String)
      }
    }
    if ($lines.Count -gt 0) {
      $txt = "id=" + $id + "`r`ntime=" + (Get-Date).ToString("s") + "`r`n----`r`n" + $log
      [System.IO.File]::WriteAllText((Join-Path $bridge "result.txt"), $txt)
      Write-Host ("[{0}] {1} line(s)" -f $id, $lines.Count)
    }
  }
  Start-Sleep -Milliseconds 300
}
