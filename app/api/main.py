"""AlphaChatter — minimal FastAPI backend serving data for the Next.js dashboard.

Run with: uvicorn app.api.main:app --reload

Analysis endpoints are read-only: they serve stored analysis_results rows
from the database and never recompute analysis on request. The /system/*
endpoints are likewise read-only: they return stored monitoring results
(system_health, pipeline_metrics, system_alerts, data-quality reports)
and never execute checks on request.
"""

import json
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.analysis.correlation import analyze_coin
from app.config import get_settings
from app.db.models import (
    AnalysisResult,
    HourlySentiment,
    PipelineMetric,
    PriceCandle,
    SystemAlert,
    SystemHealth,
)
from app.db.session import get_session

app = FastAPI(title="AlphaChatter API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

REPORTS_DIR = Path(__file__).resolve().parent.parent.parent / "reports"
DATA_QUALITY_DIR = REPORTS_DIR / "data_quality"


def _result_dict(r: AnalysisResult) -> dict:
    return {
        "coin": r.coin,
        "generated_at": r.generated_at.isoformat(),
        "sample_size": r.sample_size,
        "best_lag": r.best_lag,
        "correlation": r.correlation,
        "correlation_pvalue": r.correlation_pvalue,
        "granger_pvalue": r.granger_pvalue,
        "walk_forward_score": r.walk_forward_score,
        "signal_strength": r.signal_strength,
        "confidence": r.confidence,
        "summary": r.summary,
    }


@app.get("/coins")
def list_coins():
    return {"coins": get_settings().coin_list}


@app.get("/coins/{coin}/overlay")
def sentiment_price_overlay(coin: str, hours: int = 168):
    """Returns aligned sentiment + price series for charting (default: last 7 days)."""
    coin = coin.upper()
    session = get_session()
    try:
        sentiment_rows = (
            session.query(HourlySentiment)
            .filter_by(coin=coin)
            .order_by(HourlySentiment.hour.desc())
            .limit(hours)
            .all()
        )
        price_rows = (
            session.query(PriceCandle)
            .filter_by(coin=coin)
            .order_by(PriceCandle.open_time.desc())
            .limit(hours)
            .all()
        )
    finally:
        session.close()

    if not sentiment_rows and not price_rows:
        raise HTTPException(status_code=404, detail=f"No data yet for {coin}")

    return {
        "coin": coin,
        "sentiment": [
            {"hour": r.hour.isoformat(), "mean_sentiment": r.mean_sentiment, "post_count": r.post_count}
            for r in reversed(sentiment_rows)
        ],
        "price": [
            {"hour": r.open_time.isoformat(), "close": r.close, "volume": r.volume}
            for r in reversed(price_rows)
        ],
    }


@app.get("/coins/{coin}/analysis")
def coin_analysis(coin: str, max_lag_hours: int = 24):
    """Runs the correlation/Granger causality analysis and returns the report."""
    return analyze_coin(coin.upper(), max_lag_hours=max_lag_hours)


@app.get("/analysis/latest")
def analysis_latest():
    """Most recent stored result per coin. Read-only; no recomputation."""
    session = get_session()
    try:
        rows = (
            session.query(AnalysisResult)
            .order_by(AnalysisResult.generated_at.desc(), AnalysisResult.coin)
            .all()
        )
    finally:
        session.close()

    latest: dict[str, AnalysisResult] = {}
    for r in rows:
        latest.setdefault(r.coin, r)
    return {
        "status": "ok",
        "count": len(latest),
        "results": [_result_dict(r) for r in latest.values()],
    }


@app.get("/analysis/history")
def analysis_history(coin: str | None = None, limit: int = 100):
    """All stored analysis runs, newest first. Read-only; no recomputation."""
    session = get_session()
    try:
        query = session.query(AnalysisResult)
        if coin:
            query = query.filter_by(coin=coin.upper())
        rows = query.order_by(AnalysisResult.generated_at.desc()).limit(limit).all()
    finally:
        session.close()

    return {
        "status": "ok",
        "count": len(rows),
        "results": [_result_dict(r) for r in rows],
    }


@app.get("/analysis/{coin}")
def analysis_for_coin(coin: str, limit: int = 100):
    """History of stored analysis runs for a single coin. Read-only."""
    session = get_session()
    try:
        rows = (
            session.query(AnalysisResult)
            .filter_by(coin=coin.upper())
            .order_by(AnalysisResult.generated_at.desc())
            .limit(limit)
            .all()
        )
    finally:
        session.close()

    if not rows:
        raise HTTPException(status_code=404, detail=f"No stored analysis results for {coin.upper()}")
    return {
        "status": "ok",
        "coin": coin.upper(),
        "count": len(rows),
        "results": [_result_dict(r) for r in rows],
    }


@app.get("/analysis/report/{coin}")
def analysis_report(coin: str):
    """Latest stored research report (including summary) for a coin. Read-only."""
    session = get_session()
    try:
        row = (
            session.query(AnalysisResult)
            .filter_by(coin=coin.upper())
            .order_by(AnalysisResult.generated_at.desc())
            .first()
        )
    finally:
        session.close()

    if row is None:
        raise HTTPException(status_code=404, detail=f"Report not yet generated for {coin.upper()}")
    return {"status": "ok", "result": _result_dict(row)}


# ---------------------------------------------------------------------------
# System / monitoring endpoints (read-only; serve stored results only)
# ---------------------------------------------------------------------------


def _health_dict(r: SystemHealth) -> dict:
    return {
        "checked_at": r.checked_at.isoformat(),
        "component": r.component,
        "status": r.status,
        "message": r.message,
        "duration_ms": r.duration_ms,
    }


def _metric_dict(m: PipelineMetric) -> dict:
    return {
        "recorded_at": m.recorded_at.isoformat(),
        "raw_posts": m.raw_posts,
        "price_candles": m.price_candles,
        "sentiment_scores": m.sentiment_scores,
        "hourly_sentiment": m.hourly_sentiment,
        "analysis_results": m.analysis_results,
        "rows_added": m.rows_added,
        "runtime_ms": m.runtime_ms,
    }


def _alert_dict(a: SystemAlert) -> dict:
    return {
        "created_at": a.created_at.isoformat(),
        "alert_type": a.alert_type,
        "severity": a.severity,
        "message": a.message,
        "is_open": a.is_open,
    }


@app.get("/system/health")
def system_health(limit: int = 100):
    """Latest stored health-check component results (newest run first)."""
    session = get_session()
    try:
        rows = (
            session.query(SystemHealth)
            .order_by(SystemHealth.checked_at.desc(), SystemHealth.id.desc())
            .limit(limit)
            .all()
        )
    finally:
        session.close()

    latest_run = rows[0].checked_at.isoformat() if rows else None
    latest_per_component: dict[str, dict] = {}
    for r in rows:
        latest_per_component.setdefault(r.component, _health_dict(r))

    return {
        "status": "ok",
        "latest_run": latest_run,
        "count": len(rows),
        "summary": latest_per_component,
        "history": [_health_dict(r) for r in rows],
    }


@app.get("/system/metrics")
def system_metrics(limit: int = 50):
    """Stored pipeline_metrics snapshots (growth tracking), newest first."""
    session = get_session()
    try:
        rows = (
            session.query(PipelineMetric)
            .order_by(PipelineMetric.recorded_at.desc(), PipelineMetric.id.desc())
            .limit(limit)
            .all()
        )
    finally:
        session.close()

    if not rows:
        return {"status": "ok", "count": 0, "metrics": []}

    latest = _metric_dict(rows[0])
    previous = _metric_dict(rows[1]) if len(rows) > 1 else None
    growth = None
    if previous:
        growth = {
            key: latest[key] - previous[key]
            for key in ("raw_posts", "price_candles", "sentiment_scores",
                        "hourly_sentiment", "analysis_results")
        }
    return {
        "status": "ok",
        "count": len(rows),
        "latest": latest,
        "delta_vs_previous": growth,
        "metrics": [_metric_dict(r) for r in rows],
    }


@app.get("/system/alerts")
def system_alerts(limit: int = 50):
    """Stored alerts, newest first. Open alerts listed first."""
    session = get_session()
    try:
        rows = (
            session.query(SystemAlert)
            .order_by(SystemAlert.is_open.desc(), SystemAlert.created_at.desc())
            .limit(limit)
            .all()
        )
    finally:
        session.close()

    return {
        "status": "ok",
        "count": len(rows),
        "open_count": sum(1 for r in rows if r.is_open),
        "alerts": [_alert_dict(r) for r in rows],
    }


@app.get("/system/data-quality")
def system_data_quality():
    """Latest stored data-quality report (never re-runs checks on request)."""
    if not DATA_QUALITY_DIR.is_dir():
        raise HTTPException(status_code=404, detail="No data-quality reports stored yet")
    reports = sorted(DATA_QUALITY_DIR.glob("data_quality_*.json"))
    if not reports:
        raise HTTPException(status_code=404, detail="No data-quality reports stored yet")

    latest = reports[-1]
    try:
        payload = json.loads(latest.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError) as exc:
        raise HTTPException(status_code=500, detail=f"Report unreadable: {exc}")

    return {
        "status": "ok",
        "report_file": latest.name,
        "report": payload,
    }