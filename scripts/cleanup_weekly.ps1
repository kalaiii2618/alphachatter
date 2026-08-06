# Weekly cleanup wrapper for Windows Task Scheduler.
# Runs scripts/cleanup.py: compress logs older than 30 days, delete
# temporary reports older than 90 days. Never touches database tables.
# Appends stdout+stderr to logs/cleanup_YYYY-MM-DD.log (one file per day).
# Scheduled Sundays at 03:00 (AlphaChatter\Cleanup).

Set-Location "D:\AlphaChatter\alphachatter"
$ErrorActionPreference = "Continue"

$logDir = Join-Path (Get-Location) "logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir ("cleanup_" + (Get-Date -Format "yyyy-MM-dd") + ".log")

$py = Join-Path (Get-Location) "venv\Scripts\python.exe"
$script = Join-Path (Get-Location) "scripts\cleanup.py"

$env:PYTHONIOENCODING = "utf-8"
Add-Content -Path $logFile -Value ("===== run " + (Get-Date -Format "yyyy-MM-dd HH:mm:ss") + " =====")
$cmdLine = '"{0}" "{1}" >> "{2}" 2>&1' -f $py, $script, $logFile
& $env:ComSpec /d /c $cmdLine