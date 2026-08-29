"""AlphaChatter alert engine.

Evaluates pipeline liveness and external dependencies against thresholds
and stores any triggered alert in system_alerts (append-only). Alerts of
the same type are only inserted once while the condition persists (dedupe
on open alerts), so a healthy recovery is not followed by a stale alert.

Alert conditions:
    - no ingestion for >2 hours        (raw_posts / price_candles)
    - no scoring for >2 hours          (sentiment_scores)
    - no aggregation for >2 hours      (hourly_sentiment)
    - no analysis for >2 days          (analysis_results)
    - database unreachable
    - CoinGecko unavailable
    - StockTwits unavailable
    - disk usage >90%

No notification integrations yet - alerts are stored and served via
GET /system/alerts. Usage:
    python scripts/check_alerts.py
"""

import sys
from pathlib import Path
import time

# Allow running as a plain script from the scripts/ dir.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.db.models import AnalysisResult, HourlySentiment, RawPost, SentimentScore
from app.db.session import get_session
from app.monitoring.checks import (
    ANALYSIS_FRESH_ERROR_HOURS,
    DISK_ERROR_PCT,
    INGESTION_FRESH_ERROR_HOURS,
    SENTIMENT_FRESH_ERROR_HOURS,
    AGGREGATION_FRESH_ERROR_HOURS,
    age_hours,
    check_coingecko,
    check_database,
    check_disk,
    check_stocktwits,
    now_utc,
)
from app.monitoring.store import resolve_cleared_alerts, store_alert

STALE_INGESTION_HOURS = 2
STALE_SCORING_HOURS = 2
STALE_AGGREGATION_HOURS = 2
STALE_ANALYSIS_HOURS = 48


def _newest(session, model, col) -> object | None:
    return session.query(model).order_by(col.desc()).first()


def evaluate_conditions() -> list[tuple[str, str, str]]:
    """Return [(alert_type, severity, message)] for every triggered condition."""
    alerts: list[tuple[str, str, str]] = []
    now = now_utc()

    db = check_database()
    if db.status == "ERROR":
        alerts.append(("database_unreachable", "critical", db.message))

    coingecko = check_coingecko()
    if coingecko.status == "ERROR":
        alerts.append(("coingecko_unavailable", "critical", coingecko.message))

    stocktwits = check_stocktwits()
    if stocktwits.status == "ERROR":
        alerts.append(("stocktwits_unavailable", "warning", stocktwits.message))

    disk = check_disk()
    if disk.status == "ERROR":
        alerts.append(
            ("disk_usage_high", "critical", f"disk usage {disk.message} (>{DISK_ERROR_PCT:.0f}%)")
        )

    session = get_session()
    try:
        newest_post = _newest(session, RawPost, RawPost.fetched_at)
        age = age_hours(newest_post.fetched_at if newest_post else None)
        if age is None:
            alerts.append(("stale_ingestion", "critical", "no ingestion rows at all"))
        elif age > STALE_INGESTION_HOURS:
            alerts.append(
                (
                    "stale_ingestion",
                    "critical",
                    f"no ingestion for {age:.1f}h (> {STALE_INGESTION_HOURS}h threshold)",
                )
            )

        newest_score = _newest(session, SentimentScore, SentimentScore.scored_at)
        age = age_hours(newest_score.scored_at if newest_score else None)
        if age is None:
            alerts.append(("stale_scoring", "critical", "no sentiment scores at all"))
        elif age > STALE_SCORING_HOURS:
            alerts.append(
                (
                    "stale_scoring",
                    "critical",
                    f"no scoring for {age:.1f}h (> {STALE_SCORING_HOURS}h threshold)",
                )
            )

        newest_agg = _newest(session, HourlySentiment, HourlySentiment.hour)
        age = age_hours(newest_agg.hour if newest_agg else None)
        if age is None:
            alerts.append(("stale_aggregation", "critical", "no hourly aggregation at all"))
        elif age > STALE_AGGREGATION_HOURS:
            alerts.append(
                (
                    "stale_aggregation",
                    "critical",
                    f"no aggregation for {age:.1f}h (> {STALE_AGGREGATION_HOURS}h threshold)",
                )
            )

        newest_analysis = _newest(session, AnalysisResult, AnalysisResult.generated_at)
        age = age_hours(newest_analysis.generated_at if newest_analysis else None)
        if age is None:
            alerts.append(("stale_analysis", "warning", "no analysis results yet"))
        elif age > STALE_ANALYSIS_HOURS:
            alerts.append(
                (
                    "stale_analysis",
                    "warning",
                    f"no analysis for {age / 24:.1f} days (> {STALE_ANALYSIS_HOURS / 24:.0f} days threshold)",
                )
            )
    finally:
        session.close()

    return alerts


def main() -> int:
    started = time.perf_counter()
    triggered = evaluate_conditions()
    stored = 0
    suppressed = 0

    active_types = {alert_type for alert_type, _, _ in triggered}
    resolved = resolve_cleared_alerts(active_types)

    if resolved > 0:
        print(f"Auto-resolved {resolved} open alert(s) whose conditions cleared.")

    for alert_type, severity, message in triggered:
        if store_alert(alert_type, severity, message):
            stored += 1
            print(f"ALERT [{severity.upper()}] {alert_type}: {message}")
        else:
            suppressed += 1
            print(f"ALERT (already open, skipped) [{severity.upper()}] {alert_type}: {message}")

    print(
        f"Alert check done in {(time.perf_counter() - started) * 1000:.1f}ms: "
        f"{stored} new, {suppressed} suppressed, {resolved} resolved."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())