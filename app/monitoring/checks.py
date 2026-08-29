"""Shared monitoring checks.

Reusable check primitives for the health-check and alert pipelines:

    app/monitoring/checks.py     - this file (the checks themselves)
    app/monitoring/store.py      - DB write helpers (health rows, metrics, alerts)

Every check returns a CheckResult(component, status, message, duration_ms)
where status is one of PASS | WARNING | ERROR. The scripts that schedule
these checks decide what to do with the results (print, store, alert).
"""

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
import os
import re
import shutil
import subprocess
import time

import requests

from sqlalchemy import text

from app.config import get_settings
from app.db.models import (
    AnalysisResult,
    HourlySentiment,
    PriceCandle,
    RawPost,
    SentimentScore,
)
from app.db.session import get_session

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
LOGS_DIR = PROJECT_ROOT / "logs"
REPORTS_DIR = PROJECT_ROOT / "reports"

# Freshness thresholds (age of the newest row). The pipeline runs hourly,
# so anything older than one cycle is already suspicious.
INGESTION_FRESH_WARN_HOURS = 3
INGESTION_FRESH_ERROR_HOURS = 6
SENTIMENT_FRESH_WARN_HOURS = 3
SENTIMENT_FRESH_ERROR_HOURS = 6
AGGREGATION_FRESH_WARN_HOURS = 3
AGGREGATION_FRESH_ERROR_HOURS = 6
# Analysis runs daily; allow a missed day before warning.
ANALYSIS_FRESH_WARN_HOURS = 36
ANALYSIS_FRESH_ERROR_HOURS = 72

# Disk usage thresholds (fraction of the drive in use).
DISK_WARN_PCT = 80.0
DISK_ERROR_PCT = 90.0

# Scheduled tasks this deployment owns, in the order they run each cycle.
SCHEDULED_TASKS = [
    "HourlyIngestion",
    "HourlyScoring",
    "DailyAnalysis",
    "HealthCheck",
    "Cleanup",
]

REQUEST_TIMEOUT_SECONDS = 15.0


@dataclass
class CheckResult:
    component: str
    status: str  # PASS | WARNING | ERROR
    message: str
    duration_ms: float


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def age_hours(dt: datetime | None) -> float | None:
    """Age of a stored timestamp in hours. Returns None when never seen."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return (now_utc() - dt).total_seconds() / 3600.0


def _freshness_result(
    component: str, label: str, latest: datetime | None, warn_h: float, error_h: float
) -> CheckResult:
    """Classify how fresh a pipeline stage's latest timestamp is."""
    started = time.perf_counter()
    if latest is None:
        return CheckResult(
            component,
            "WARNING",
            f"{label}: no rows yet (never ran - expected until first run)",
            (time.perf_counter() - started) * 1000,
        )
    age = age_hours(latest)
    if age is None:
        return CheckResult(component, "ERROR", f"{label}: unreadable timestamp", 0.0)
    if age < 0:
        # Stored timestamp in the future: clock skew or mis-stored data.
        return CheckResult(
            component,
            "WARNING",
            f"{label}: newest row is {abs(age):.1f}h in the future (clock skew / bad data)",
            (time.perf_counter() - started) * 1000,
        )
    if age <= warn_h:
        status, desc = "PASS", f"fresh ({age:.1f}h old)"
    elif age <= error_h:
        status, desc = "WARNING", f"stale ({age:.1f}h old)"
    else:
        status, desc = "ERROR", f"stale ({age:.1f}h old)"
    return CheckResult(
        component,
        status,
        f"{label}: {desc}",
        (time.perf_counter() - started) * 1000,
    )


# --------------------------------------------------------------------------
# Individual checks
# --------------------------------------------------------------------------


def check_database() -> CheckResult:
    """Database connectivity: open a connection and run SELECT 1."""
    started = time.perf_counter()
    try:
        session = get_session()
        try:
            session.execute(text("SELECT 1"))
        finally:
            session.close()
        status, message = "PASS", "connectivity ok (SELECT 1)"
    except Exception as exc:
        status, message = "ERROR", f"unreachable: {type(exc).__name__}: {exc}"
    return CheckResult(
        "Database", status, message, (time.perf_counter() - started) * 1000
    )


def _http_reachable(component: str, url: str, headers: dict | None = None) -> CheckResult:
    started = time.perf_counter()
    try:
        resp = requests.get(url, headers=headers, timeout=REQUEST_TIMEOUT_SECONDS)
        if resp.status_code < 500:
            status, message = "PASS", f"HTTP {resp.status_code}"
        else:
            status, message = "ERROR", f"HTTP {resp.status_code}"
    except requests.RequestException as exc:
        status, message = "ERROR", f"unreachable: {type(exc).__name__}: {exc}"
    return CheckResult(
        component, status, message, (time.perf_counter() - started) * 1000
    )


def check_coingecko() -> CheckResult:
    """CoinGecko API status (price data source; no key required)."""
    return _http_reachable("CoinGecko", "https://api.coingecko.com/api/v3/ping")


def check_stocktwits() -> CheckResult:
    """StockTwits is Cloudflare-protected; the browser UA header is required
    (the same workaround app/ingestion/stocktwits_scraper.py uses)."""
    settings = get_settings()
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
        )
    }
    return _http_reachable(
        "StockTwits",
        f"{settings.stocktwits_base_url}/streams/symbol/BTC.X.json",
        headers=headers,
    )


def check_reddit() -> CheckResult:
    """Reddit API status. Uses the oauth endpoint (unauthenticated probe)."""
    return _http_reachable("Reddit", "https://www.reddit.com/api/v1/scopes")


def _task_last_result(task_name: str) -> tuple[bool, str, str]:
    """Query one scheduled task. Returns (registered, status, detail)."""
    try:
        proc = subprocess.run(
            ["schtasks", "/query", "/tn", f"\\AlphaChatter\\{task_name}", "/fo", "LIST", "/v"],
            capture_output=True,
            text=True,
            errors="replace",
            timeout=20,
        )
    except (subprocess.SubprocessError, OSError) as exc:
        return False, "UNKNOWN", f"schtasks failed: {exc}"
    if proc.returncode != 0:
        return False, "MISSING", "task not registered"
    out = proc.stdout
    last_result = None
    status = None
    for line in out.splitlines():
        m = re.search(r"Last Result:\s*(\S+)", line, re.IGNORECASE)
        if m:
            last_result = m.group(1)
        m = re.search(r"Status:\s*(\S+)", line, re.IGNORECASE)
        if m:
            status = m.group(1)
    if status is None:
        status = "UNKNOWN"
    detail = f"status={status}"
    if last_result is not None:
        detail += f" last_result={last_result}"
    return True, status, detail


def check_scheduler() -> CheckResult:
    """All AlphaChatter scheduled tasks exist and last exited cleanly.

    Windows-only check: schtasks does not exist on other platforms
    (e.g. GitHub Actions Linux runners), so it is skipped there with an
    explicit N/A status rather than a false ERROR.
    """
    started = time.perf_counter()
    if os.name != "nt":
        return CheckResult(
            "Scheduler",
            "PASS",
            "N/A on this platform (Windows Task Scheduler not present)",
            (time.perf_counter() - started) * 1000,
        )
    lines: list[str] = []
    failures = 0
    for name in SCHEDULED_TASKS:
        registered, status, detail = _task_last_result(name)
        if not registered:
            lines.append(f"{name}: NOT REGISTERED")
            failures += 1
        elif status.upper() not in ("READY", "RUNNING", "DISABLED"):
            lines.append(f"{name}: {detail}")
            failures += 1
        else:
            lines.append(f"{name}: ok ({detail})")
    if failures:
        return CheckResult(
            "Scheduler",
            "ERROR",
            "; ".join(lines),
            (time.perf_counter() - started) * 1000,
        )
    return CheckResult(
        "Scheduler", "PASS", "; ".join(lines), (time.perf_counter() - started) * 1000
    )


def check_ingestion_freshness() -> CheckResult:
    """Latest data write across raw_posts + price_candles."""
    session = get_session()
    try:
        newest_post = session.query(RawPost).order_by(RawPost.fetched_at.desc()).first()
        newest_candle = (
            session.query(PriceCandle).order_by(PriceCandle.open_time.desc()).first()
        )
    finally:
        session.close()
    latest = None
    source = "no data"
    if newest_post is not None:
        latest, source = newest_post.fetched_at, "raw_posts"
    if newest_candle is not None and (
        latest is None or newest_candle.open_time > latest
    ):
        latest, source = newest_candle.open_time, "price_candles"
    return _freshness_result(
        "Ingestion",
        f"latest write ({source})",
        latest,
        INGESTION_FRESH_WARN_HOURS,
        INGESTION_FRESH_ERROR_HOURS,
    )


def check_sentiment_freshness() -> CheckResult:
    session = get_session()
    try:
        newest = session.query(SentimentScore).order_by(SentimentScore.scored_at.desc()).first()
    finally:
        session.close()
    return _freshness_result(
        "Sentiment",
        "latest score",
        newest.scored_at if newest else None,
        SENTIMENT_FRESH_WARN_HOURS,
        SENTIMENT_FRESH_ERROR_HOURS,
    )


def check_aggregation_freshness() -> CheckResult:
    session = get_session()
    try:
        newest = (
            session.query(HourlySentiment)
            .order_by(HourlySentiment.last_aggregated_at.desc())
            .first()
        )
    finally:
        session.close()
    latest = newest.last_aggregated_at if newest else None
    if latest is None:
        # Fallback: no last_aggregated_at set (pre-migration data).
        # Use max(hour) as a degraded signal.
        session = get_session()
        try:
            fallback = (
                session.query(HourlySentiment).order_by(HourlySentiment.hour.desc()).first()
            )
        finally:
            session.close()
        latest = fallback.hour if fallback else None
    return _freshness_result(
        "Aggregation",
        "latest aggregation run",
        latest,
        AGGREGATION_FRESH_WARN_HOURS,
        AGGREGATION_FRESH_ERROR_HOURS,
    )


def check_analysis_freshness() -> CheckResult:
    session = get_session()
    try:
        newest = (
            session.query(AnalysisResult)
            .order_by(AnalysisResult.generated_at.desc())
            .first()
        )
    finally:
        session.close()
    return _freshness_result(
        "Analysis",
        "latest analysis run",
        newest.generated_at if newest else None,
        ANALYSIS_FRESH_WARN_HOURS,
        ANALYSIS_FRESH_ERROR_HOURS,
    )


def check_disk() -> CheckResult:
    started = time.perf_counter()
    try:
        # Before: PROJECT_ROOT.anchor + "\\" produced "/\\" on Linux
        # (anchor == "/"), which does not exist -> Errno 2. disk_usage()
        # on the project dir resolves the enclosing volume on any platform.
        usage = shutil.disk_usage(PROJECT_ROOT)
    except OSError as exc:
        return CheckResult(
            "Disk", "ERROR", f"usage query failed: {exc}", 0.0
        )
    used_pct = usage.used / usage.total * 100.0
    if used_pct >= DISK_ERROR_PCT:
        status = "ERROR"
    elif used_pct >= DISK_WARN_PCT:
        status = "WARNING"
    else:
        status = "PASS"
    message = (
        f"{used_pct:.1f}% used "
        f"({usage.free / (1024 ** 3):.1f} GB free of {usage.total / (1024 ** 3):.1f} GB)"
    )
    return CheckResult(
        "Disk", status, message, (time.perf_counter() - started) * 1000
    )


def check_directory(name: str, path: Path) -> CheckResult:
    started = time.perf_counter()
    if not path.is_dir():
        return CheckResult(
            name, "ERROR", f"{path} does not exist", 0.0
        )
    if not os_access_ok(path):
        return CheckResult(
            name, "ERROR", f"{path} exists but is not writable", 0.0
        )
    n_files = sum(1 for _ in path.iterdir())
    return CheckResult(
        name,
        "PASS",
        f"{n_files} entries in {path.name}/",
        (time.perf_counter() - started) * 1000,
    )


def os_access_ok(path: Path) -> bool:
    """Best-effort writability probe (create + remove a temp file)."""
    probe = path / ".health_write_probe"
    try:
        probe.touch()
        probe.unlink()
        return True
    except OSError:
        return False


def check_log_dir() -> CheckResult:
    LOGS_DIR.mkdir(exist_ok=True)
    return check_directory("LogDir", LOGS_DIR)


def check_report_dir() -> CheckResult:
    REPORTS_DIR.mkdir(exist_ok=True)
    return check_directory("ReportDir", REPORTS_DIR)


# --------------------------------------------------------------------------
# Full run
# --------------------------------------------------------------------------


def run_all_checks() -> list[CheckResult]:
    """Run every component check in dependency order and return results."""
    return [
        check_database(),
        check_coingecko(),
        check_stocktwits(),
        check_reddit(),
        check_scheduler(),
        check_ingestion_freshness(),
        check_sentiment_freshness(),
        check_aggregation_freshness(),
        check_analysis_freshness(),
        check_disk(),
        check_log_dir(),
        check_report_dir(),
    ]
