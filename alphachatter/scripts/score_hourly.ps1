# Hourly scoring+aggregation wrapper for Windows Task Scheduler.
# Runs, in order: python -m app.sentiment.finbert_scorer
#                python -m app.analysis.aggregate
# Appends stdout+stderr to logs/scoring_YYYY-MM-DD.log (one file per day).
# Scheduled ~15 min after HourlyIngestion so ingestion finishes first.

Set-Location "D:\AlphaChatter\alphachatter"
$ErrorActionPreference = "Continue"

# HF cache lives under D:\AI\Models\HuggingFace (user-level env var that
# scheduled tasks running as S4U/SYSTEM do not inherit). Pin it explicitly.
$env:HF_HOME = "D:\AI\Models\HuggingFace"
$env:TRANSFORMERS_CACHE = "D:\AI\Models\HuggingFace"

$logDir = Join-Path (Get-Location) "logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir ("scoring_" + (Get-Date -Format "yyyy-MM-dd") + ".log")

$py = Join-Path (Get-Location) "venv\Scripts\python.exe"

$env:PYTHONIOENCODING = "utf-8"
Add-Content -Path $logFile -Value ("===== run " + (Get-Date -Format "yyyy-MM-dd HH:mm:ss") + " =====")

$cmdScore = '"{0}" -m app.sentiment.finbert_scorer >> "{1}" 2>&1' -f $py, $logFile
$cmdAggregate = '"{0}" -m app.analysis.aggregate >> "{1}" 2>&1' -f $py, $logFile

& $env:ComSpec /d /c $cmdScore
& $env:ComSpec /d /c $cmdAggregate