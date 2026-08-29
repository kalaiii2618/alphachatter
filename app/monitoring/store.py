"""DB write helpers for the monitoring layer.

Keeps the scheduled scripts thin: health rows, pipeline metrics and
alerts are appended here, all through the same session pattern used by
the rest of the project (short-lived sessions, closed in finally).
"""

from datetime import datetime, timezone

from sqlalchemy import func

from app.db.models import (
    AnalysisResult,
    HourlySentiment,
    PipelineMetric,
    PriceCandle,
    RawPost,
    SentimentScore,
    SystemAlert,
    SystemHealth,
)
from app.db.session import get_session

METRIC_TABLES = [
    ("raw_posts", RawPost),
    ("price_candles", PriceCandle),
    ("sentiment_scores", SentimentScore),
    ("hourly_sentiment", HourlySentiment),
    ("analysis_results", AnalysisResult),
]


def store_health_rows(rows: list, checked_at: datetime | None = None) -> int:
    """Append one system_health row per check result. Returns rows stored."""
    checked_at = checked_at or datetime.now(timezone.utc)
    session = get_session()
    stored = 0
    try:
        for r in rows:
            session.add(
                SystemHealth(
                    checked_at=checked_at,
                    component=r.component,
                    status=r.status,
                    message=r.message,
                    duration_ms=round(r.duration_ms, 3),
                )
            )
            stored += 1
        session.commit()
    finally:
        session.close()
    return stored


def record_pipeline_metrics(runtime_ms: float) -> PipelineMetric:
    """Snapshot table counts and store a pipeline_metrics row.

    rows_added is the total delta against the previous snapshot, allowing
    growth tracking between runs.
    """
    session = get_session()
    try:
        counts = {
            name: session.query(model).count() for name, model in METRIC_TABLES
        }
        previous = (
            session.query(PipelineMetric)
            .order_by(PipelineMetric.recorded_at.desc())
            .first()
        )
        if previous is None:
            rows_added = 0
        else:
            rows_added = max(
                0,
                counts["raw_posts"] - previous.raw_posts
                + counts["price_candles"] - previous.price_candles
                + counts["sentiment_scores"] - previous.sentiment_scores
                + counts["hourly_sentiment"] - previous.hourly_sentiment
                + counts["analysis_results"] - previous.analysis_results,
            )
        metric = PipelineMetric(
            raw_posts=counts["raw_posts"],
            price_candles=counts["price_candles"],
            sentiment_scores=counts["sentiment_scores"],
            hourly_sentiment=counts["hourly_sentiment"],
            analysis_results=counts["analysis_results"],
            rows_added=rows_added,
            runtime_ms=round(runtime_ms, 3),
        )
        session.add(metric)
        session.commit()
        session.refresh(metric)
        return metric
    finally:
        session.close()


def open_alert_exists(alert_type: str) -> bool:
    """True when an unresolved alert of this type is already stored."""
    session = get_session()
    try:
        return (
            session.query(SystemAlert)
            .filter_by(alert_type=alert_type, is_open=True)
            .first()
            is not None
        )
    finally:
        session.close()


def store_alert(alert_type: str, severity: str, message: str) -> bool:
    """Insert one alert row unless an open alert of the same type exists.

    Returns True when a new row was stored, False when suppressed (dupe).
    """
    if open_alert_exists(alert_type):
        return False
    session = get_session()
    try:
        session.add(
            SystemAlert(
                alert_type=alert_type,
                severity=severity,
                message=message,
                is_open=True,
            )
        )
        session.commit()
        return True
    finally:
        session.close()


def resolve_cleared_alerts(active_alert_types: set[str]) -> int:
    """Mark is_open=False for any open alert whose alert_type is no longer active."""
    session = get_session()
    try:
        open_alerts = (
            session.query(SystemAlert)
            .filter_by(is_open=True)
            .all()
        )
        resolved_count = 0
        for alert in open_alerts:
            if alert.alert_type not in active_alert_types:
                alert.is_open = False
                resolved_count += 1
        if resolved_count > 0:
            session.commit()
        return resolved_count
    finally:
        session.close()

