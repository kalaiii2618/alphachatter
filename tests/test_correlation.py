"""Focused regression tests for AlphaChatter's research primitives."""

import numpy as np
import pandas as pd

from app.analysis.correlation import _pearson_at_lag, analyze_coin


def test_pearson_lag_positive_means_sentiment_leads():
    idx = pd.date_range("2026-01-01", periods=80, freq="h", tz="UTC")
    sentiment = np.arange(80, dtype=float)
    returns = np.roll(sentiment, 3)
    df = pd.DataFrame({"sentiment": sentiment, "log_return": returns}, index=idx)

    r, p = _pearson_at_lag(df, 3)

    assert r > 0.99
    assert p < 1e-20


def test_analyze_coin_reports_insufficient_data(monkeypatch):
    idx = pd.date_range("2026-01-01", periods=20, freq="h", tz="UTC")
    frame = pd.DataFrame(
        {"sentiment": np.zeros(20), "log_return": np.zeros(20)}, index=idx
    )
    monkeypatch.setattr("app.analysis.correlation._load_series", lambda coin: frame)

    result = analyze_coin("BTC")

    assert result["status"] == "insufficient_data"
    assert result["n_hours"] == 20


def test_analyze_coin_returns_null_result_for_noise(monkeypatch):
    rng = np.random.default_rng(42)
    idx = pd.date_range("2026-01-01", periods=120, freq="h", tz="UTC")
    frame = pd.DataFrame(
        {
            "sentiment": rng.normal(size=120),
            "log_return": rng.normal(size=120),
        },
        index=idx,
    )
    monkeypatch.setattr("app.analysis.correlation._load_series", lambda coin: frame)

    result = analyze_coin("BTC", max_lag_hours=6)

    assert result["status"] == "ok"
    assert result["confirmed_signals"] == []
    assert "No lag survived" in result["conclusion"]
