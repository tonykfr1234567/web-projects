# record.ps1 - record the user's own gameplay (touch events + screenshots) for Claude to learn from
param([string]$Dir = $PSScriptRoot, [string]$Serial = "127.0.0.1:21503")
$cands = @("D:\Program Files\Microvirt\MEmu\adb.exe", "C:\Program Files\Microvirt\MEmu\adb.exe")
$adb = $cands | Where-Object { [System.IO.File]::Exists($_) } | Select-Object -First 1
# stop autopilot so it does not fight the user
[System.IO.File]::WriteAllText((Join-Path $Dir "bridge\STOP"), "stop")
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -match "autopilot\.ps1" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
$stamp = (Get-Date).ToString("yyyyMMdd_HHmm")
$rec = Join-Path $Dir ("records\rec_" + $stamp)
$shots = Join-Path $rec "shots"
[System.IO.Directory]::CreateDirectory($shots) | Out-Null
& $adb connect $Serial | Out-Null
(& $adb -s $Serial shell getevent -p 2>&1 | Out-String) | Set-Variable info
[System.IO.File]::WriteAllText((Join-Path $rec "devinfo.txt"), $info)
(& $adb -s $Serial shell wm size 2>&1 | Out-String) | Set-Variable wm
[System.IO.File]::AppendAllText((Join-Path $rec "devinfo.txt"), "`r`n" + $wm)
$ev = Join-Path $rec "events.txt"
$psi0 = New-Object System.Diagnostics.ProcessStartInfo("cmd.exe", ('/c ""' + $adb + '" -s ' + $Serial + ' shell getevent -lt > "' + $ev + '""'))
$psi0.UseShellExecute = $false; $psi0.CreateNoWindow = $true
$p = [System.Diagnostics.Process]::Start($psi0)
Add-Type -AssemblyName System.Drawing
$job = Start-Job -ScriptBlock {
  param($adb,$Serial,$shots)
  while ($true) {
    $t = (Get-Date).ToString("HHmmss_fff")
    $psi = New-Object System.Diagnostics.ProcessStartInfo($adb, "-s $Serial exec-out screencap -p")
    $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.CreateNoWindow = $true
    $pr = [System.Diagnostics.Process]::Start($psi); $ms = New-Object System.IO.MemoryStream
    $pr.StandardOutput.BaseStream.CopyTo($ms); $pr.WaitForExit()
    [System.IO.File]::WriteAllBytes((Join-Path $shots ($t + ".png")), $ms.ToArray())
    Start-Sleep -Milliseconds 1500
  }
} -ArgumentList $adb,$Serial,$shots
Write-Host "=========================================="
Write-Host " RECORDING... play the game normally now."
Write-Host " Press ENTER here when you are done."
Write-Host "=========================================="
Read-Host | Out-Null
Stop-Job $job; Remove-Job $job -Force
& taskkill.exe /T /F /PID $p.Id | Out-Null
Write-Host ("Saved to " + $rec)
Start-Sleep -Seconds 2
