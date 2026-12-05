# sync_codex.ps1 - pull private-skills-repo and install skills to Codex + Claude (background)
$ErrorActionPreference = "Continue"
$repo = Join-Path $env:USERPROFILE "private-skills-repo"
$log = Join-Path $PSScriptRoot "logs\sync_codex.log"
function L($t){ [System.IO.File]::AppendAllText($log, ((Get-Date).ToString("s") + " " + $t + "`r`n")) }
if (-not [System.IO.Directory]::Exists($repo)) { git clone https://github.com/tonykfr1234567/your-private-skills-repo $repo 2>&1 | ForEach-Object { L $_ } }
Set-Location -LiteralPath $repo
python scripts/sync.py pull 2>&1 | ForEach-Object { L $_ }
python scripts/validate.py 2>&1 | ForEach-Object { L $_ }
python scripts/sync.py install 2>&1 | ForEach-Object { L $_ }
python scripts/sync.py status 2>&1 | ForEach-Object { L $_ }
L "done"
