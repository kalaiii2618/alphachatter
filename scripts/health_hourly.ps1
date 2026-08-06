# Hourly health-check wrapper for Windows Task Scheduler.
# Runs, in order: scripts/health_check.py
#                scripts/data_quality.py
#                scripts/check_alerts.py
# Appends stdout+stderr to logs/health_YYYY-MM-DD.log (one file per day).
# Scheduled hourly at :30 (AlphaChatter\HealthCheck), 15 min after scoring.
# Uses cmd /c redirection so the log stays plain UTF-8 text.

Set-Location "D:\AlphaChatter\alphachatter"
$ErrorActionPreference = "Continue"

$logDir = Join-Path (Get-Location) "logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir ("health_" + (Get-Date -Format "yyyy-MM-dd") + ".log")

$py = Join-Path (Get-Location) "venv\Scripts\python.exe"

$env:PYTHONIOENCODING = "utf-8"
Add-Content -Path $logFile -Value ("===== run " + (Get-Date -Format "yyyy-MM-dd HH:mm:ss") + " =====")

$cmdHealth = '"{0}" "scripts\health_check.py" >> "{1}" 2>&1' -f $py, $logFile
$cmdQuality = '"{0}" "scripts\data_quality.py" >> "{1}" 2>&1' -f $py, $logFile
$cmdAlerts = '"{0}" "scripts\check_alerts.py" >> "{1}" 2>&1' -f $py, $logFile

& $env:ComSpec /d /c $cmdHealth
& $env:ComSpec /d /c $cmdQuality
& $env:ComSpec /d /c $cmdAlerts