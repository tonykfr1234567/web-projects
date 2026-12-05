param([string]$Dir = $PSScriptRoot, [string]$Serial = "127.0.0.1:21503")
$cands = @("D:\Program Files\Microvirt\MEmu\adb.exe", "C:\Program Files\Microvirt\MEmu\adb.exe")
$adb = $cands | Where-Object { [System.IO.File]::Exists($_) } | Select-Object -First 1
$stopRec = Join-Path $Dir "bridge\STOP_REC"
if ([System.IO.File]::Exists($stopRec)) { [System.IO.File]::Delete($stopRec) }
$stamp = (Get-Date).ToString("yyyyMMdd_HHmmss")
$rec = Join-Path $Dir ("records\rec_" + $stamp)
$shots = Join-Path $rec "shots"
[System.IO.Directory]::CreateDirectory($shots) | Out-Null
[System.IO.File]::WriteAllText((Join-Path $Dir "bridge\CURRENT_REC.txt"), $rec)
& $adb connect $Serial | Out-Null
(& $adb -s $Serial shell getevent -p 2>&1 | Out-String) | Set-Variable info
[System.IO.File]::WriteAllText((Join-Path $rec "devinfo.txt"), $info)
(& $adb -s $Serial shell wm size 2>&1 | Out-String) | Set-Variable wm
[System.IO.File]::AppendAllText((Join-Path $rec "devinfo.txt"), "`r`n" + $wm)
$ev = Join-Path $rec "events.txt"
$psi0 = New-Object System.Diagnostics.ProcessStartInfo("cmd.exe", ('/c ""' + $adb + '" -s ' + $Serial + ' shell getevent -lt > "' + $ev + '""'))
$psi0.UseShellExecute = $false; $psi0.CreateNoWindow = $true
$p = [System.Diagnostics.Process]::Start($psi0)
try {
  while (-not [System.IO.File]::Exists($stopRec)) {
    $t = (Get-Date).ToString("HHmmss_fff")
    $psi = New-Object System.Diagnostics.ProcessStartInfo($adb, "-s $Serial exec-out screencap -p")
    $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.CreateNoWindow = $true
    $pr = [System.Diagnostics.Process]::Start($psi); $ms = New-Object System.IO.MemoryStream
    $pr.StandardOutput.BaseStream.CopyTo($ms); $pr.WaitForExit(5000)
    if ($ms.Length -gt 1024) {
      [System.IO.File]::WriteAllBytes((Join-Path $shots ($t + ".png")), $ms.ToArray())
    }
    Start-Sleep -Milliseconds 1200
  }
} finally {
  & taskkill.exe /T /F /PID $p.Id 2>&1 | Out-Null
}