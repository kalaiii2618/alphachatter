"""Programmatic research summary generation for analysis runs.

Derives report-level labels (best lag, signal strength, confidence) from
the raw output of app/analysis/correlation.analyze_coin(), then renders
the human-readable summary block. Everything is deterministic rules over
the statistics - no LLMs, no paid APIs.

Called by scripts/run_analysis.py; the API serves the stored summary text
verbatim.
"""

from datetime import datetime, timezone


def best_signal_from(raw_result: dict) -> tuple[int | None, float | None, float | None]:
    """Return (lag_hours, pearson_r, bh_corrected_p) of the strongest
    confirmed signal (largest |r| among lags that survived multiple-
    comparison correction AND out-of-sample replication), or (None, None,
    None) when no signal survived both checks.
    """
    confirmed = raw_result.get("confirmed_signals") or []
    if not confirmed:
        return None, None, None
    best = max(confirmed, key=lambda lr: abs(lr.get("pearson_r") or 0))
    return (
        best.get("lag_hours"),
        best.get("pearson_r"),
        best.get("p_value_bh_corrected"),
    )


def granger_pvalue_from(raw_result: dict) -> float | None:
    """f-test p-value of the Granger causality test, None if unavailable."""
    gc = raw_result.get("granger_causality") or {}
    p = gc.get("f_p_value")
    if p is None:
        return None
    try:
        return float(p)
    except (TypeError, ValueError):
        return None


def signal_strength_from(correlation: float | None) -> str:
    """Strength label from the correlation magnitude at the best lag."""
    if correlation is None:
        return "none"
    magnitude = abs(correlation)
    if magnitude >= 0.5:
        return "strong"
    if magnitude >= 0.3:
        return "moderate"
    if magnitude >= 0.1:
        return "weak"
    return "negligible"


def confidence_from(
    sample_size: int,
    granger_pvalue: float | None,
    walk_forward_score: float | None,
    correlation: float | None,
) -> str:
    """Confidence label from sample depth, Granger significance and
    out-of-sample replication direction."""
    if (
        sample_size >= 150
        and granger_pvalue is not None
        and granger_pvalue <= 0.05
        and walk_forward_score is not None
        and correlation is not None
        and walk_forward_score * correlation > 0
    ):
        return "high"
    if sample_size >= 100 and walk_forward_score is not None and abs(walk_forward_score) > 0.05:
        return "medium"
    return "low"


def _interpretation(best_lag: int | None) -> str:
    if best_lag is None:
        return (
            "No statistically reliable lead/lag relationship was found between "
            "social sentiment and price returns over this observation period. "
            "This is a legitimate finding - the current window does not support "
            "sentiment as a predictive feature."
        )
    if best_lag > 0:
        hours = best_lag
        return (
            f"Social sentiment appears to lead price movement by approximately "
            f"{hours} hour{'s' if hours != 1 else ''} during this observation period."
        )
    if best_lag < 0:
        hours = abs(best_lag)
        return (
            f"Social sentiment appears to lag price movement by approximately "
            f"{hours} hour{'s' if hours != 1 else ''}, indicating sentiment is "
            f"reactive to price moves rather than predictive."
        )
    return (
        "Social sentiment and price returns moved contemporaneously during this "
        "observation period; neither leads the other."
    )


def _recommendation(confidence: str, best_lag: int | None) -> str:
    if confidence == "high" and best_lag is not None:
        return (
            "The relationship survived Granger causality and out-of-sample "
            "replication checks. Continue accumulating data to confirm the "
            "signal is stable before considering predictive deployment."
        )
    return "Continue monitoring before considering predictive deployment."


def build_summary(
    coin: str,
    sample_size: int,
    data_window_hours: int,
    best_lag: int | None,
    correlation: float | None,
    granger_pvalue: float | None,
    confidence: str,
) -> str:
    """Render the professional research summary block stored in the DB,
    exported to reports/ and served by the API. Matches the report layout
    (Coin / Data Window / Samples / Best Lag / Correlation / Granger /
    Confidence / Interpretation / Recommendation)."""
    lag_label = "None detected" if best_lag is None else f"{best_lag:+d} Hours"
    corr_label = "N/A" if correlation is None else f"{correlation:.2f}"
    granger_label = "N/A" if granger_pvalue is None else f"{granger_pvalue:.3f}"

    return (
        f"Coin:\n{coin}\n"
        f"\nData Window:\nLast {max(1, round(data_window_hours))} Hours\n"
        f"\nSamples:\n{sample_size}\n"
        f"\nBest Lag:\n{lag_label}\n"
        f"\nCorrelation:\n{corr_label}\n"
        f"\nGranger:\n{granger_label}\n"
        f"\nConfidence:\n{confidence.capitalize()}\n"
        f"\nInterpretation:\n\n{_interpretation(best_lag)}\n"
        f"\nRecommendation:\n\n{_recommendation(confidence, best_lag)}"
    )


def build_insufficient_summary(coin: str, current_samples: int, required_samples: int) -> str:
    """Summary block for a run that could not execute due to thin data."""
    return (
        f"Coin:\n{coin}\n"
        f"\nStatus:\ninsufficient_data\n"
        f"\nSamples:\n{current_samples}\n"
        f"\nRequired Samples:\n{required_samples}\n"
        f"\nInterpretation:\n\n"
        f"Not enough aligned hourly samples to run the analysis. {coin} currently "
        f"has {current_samples} hours of sentiment+price history; the pipeline "
        f"requires at least {required_samples} (50 hours minimum, preferably "
        f"150-300). Keep the scheduler running and re-check after the threshold "
        f"is crossed."
    )


def data_window_hours_from(first_hour, last_hour) -> int:
    """Whole-hour span of the aligned series used in the report."""
    if first_hour is None or last_hour is None:
        return 0
    hours = (last_hour - first_hour).total_seconds() / 3600
    return max(1, round(hours))


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
