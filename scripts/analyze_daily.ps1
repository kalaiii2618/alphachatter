# Daily analysis wrapper for Windows Task Scheduler.
# Runs scripts/run_analysis.py ALL: cross-correlation, lag analysis,
# Granger causality and walk-forward validation for every coin, then
# stores results in analysis_results and exports JSON/CSV/MD reports.
# Appends stdout+stderr to logs/analysis_YYYY-MM-DD.log (one file per day).
# Scheduled once daily (AlphaChatter\DailyAnalysis) at 01:00.
# Uses cmd /c redirection (not PowerShell *>>) so the log stays plain
# UTF-8 text, matching the ingestion/scoring wrappers.

Set-Location "D:\AlphaChatter\alphachatter"
$ErrorActionPreference = "Continue"

$logDir = Join-Path (Get-Location) "logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir ("analysis_" + (Get-Date -Format "yyyy-MM-dd") + ".log")

$py = Join-Path (Get-Location) "venv\Scripts\python.exe"
$script = Join-Path (Get-Location) "scripts\run_analysis.py"

$env:PYTHONIOENCODING = "utf-8"
Add-Content -Path $logFile -Value ("===== run " + (Get-Date -Format "yyyy-MM-dd HH:mm:ss") + " =====")
$cmdLine = '"{0}" "{1}" ALL >> "{2}" 2>&1' -f $py, $script, $logFile
& $env:ComSpec /d /c $cmdLine
