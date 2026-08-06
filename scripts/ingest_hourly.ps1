# Hourly ingestion wrapper for Windows Task Scheduler.
# Runs scripts/run_ingestion.py with the project venv's python, appending
# stdout+stderr to logs/ingestion_YYYY-MM-DD.log (one file per day).
# Working directory is pinned to the project root so .env is loaded.
# Uses cmd /c redirection (not PowerShell *>>) so the log stays plain
# UTF-8 text without PowerShell's ErrorRecord wrapping on stderr.

Set-Location "D:\AlphaChatter\alphachatter"
$ErrorActionPreference = "Continue"

$logDir = Join-Path (Get-Location) "logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir ("ingestion_" + (Get-Date -Format "yyyy-MM-dd") + ".log")

$py = Join-Path (Get-Location) "venv\Scripts\python.exe"
$script = Join-Path (Get-Location) "scripts\run_ingestion.py"

$env:PYTHONIOENCODING = "utf-8"
Add-Content -Path $logFile -Value ("===== run " + (Get-Date -Format "yyyy-MM-dd HH:mm:ss") + " =====")
$cmdLine = '"{0}" "{1}" >> "{2}" 2>&1' -f $py, $script, $logFile
& $env:ComSpec /d /c $cmdLine