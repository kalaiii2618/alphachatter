"""Run the full analysis pipeline for one or all coins.

For each selected coin:
    1. Load hourly_sentiment + price_candles as an aligned hourly series
    2. Verify the minimum sample threshold (50 aligned hours)
    3. Run cross-correlation, lag analysis, Granger causality and
       walk-forward validation (reusing app/analysis.correlation unchanged)
    4. Produce a structured AnalysisResult object
    5. Store it in analysis_results (append-only) and export JSON / CSV / MD
       reports under reports/

Usage:
    python scripts/run_analysis.py BTC
    python scripts/run_analysis.py BTC ETH
    python scripts/run_analysis.py ALL

Run once daily via the AlphaChatter\\DailyAnalysis scheduled task
(scripts/analyze_daily.ps1). Insufficient-data runs never crash and are
reported with status = insufficient_data.
"""

import argparse
import csv
import json
import sys
from dataclasses import asdict, dataclass
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import numpy as np

from app.analysis.correlation import _load_series, _pearson_at_lag, analyze_coin
from app.analysis.summarizer import (
    best_signal_from,
    build_insufficient_summary,
    build_summary,
    confidence_from,
    data_window_hours_from,
    granger_pvalue_from,
    signal_strength_from,
    utc_now_iso,
)
from app.config import get_settings
from app.db.models import AnalysisResult as AnalysisResultRow
from app.db.session import get_session

REQUIRED_SAMPLES = 50
MAX_LAG_HOURS = 24
TRAIN_FRAC = 0.7  # same split the correlation module uses

PROJECT_ROOT = Path(__file__).resolve().parent.parent
REPORTS_DIR = PROJECT_ROOT / "reports"


@dataclass
class AnalysisResult:
    coin: str
    generated_at: str
    sample_size: int
    status: str = "ok"
    required_samples: int = REQUIRED_SAMPLES
    current_samples: int = 0
    data_window_hours: int = 0
    best_lag: int | None = None
    correlation: float | None = None
    correlation_pvalue: float | None = None
    granger_pvalue: float | None = None
    walk_forward_score: float | None = None
    signal_strength: str = "none"
    confidence: str = "low"
    summary: str = ""


def _out_of_sample_pearson(df, lag: int) -> float | None:
    """Walk-forward replication check: Pearson r on the held-out window at
    the best lag, same train/test split the correlation module uses."""
    if df is None or lag is None or len(df) < 10:
        return None
    split_idx = int(len(df) * TRAIN_FRAC)
    test_df = df.iloc[split_idx:]
    r, _ = _pearson_at_lag(test_df, lag)
    if r is None or np.isnan(r):
        return None
    return round(float(r), 4)


def run_coin(coin: str, df, generated_at: str) -> AnalysisResult:
    sample_size = 0 if df is None else len(df)
    data_window = (
        data_window_hours_from(df.index.min(), df.index.max()) if df is not None and len(df) else 0
    )

    if sample_size < REQUIRED_SAMPLES:
        return AnalysisResult(
            coin=coin,
            generated_at=generated_at,
            sample_size=sample_size,
            status="insufficient_data",
            current_samples=sample_size,
            data_window_hours=data_window,
            summary=build_insufficient_summary(coin, sample_size, REQUIRED_SAMPLES),
        )

    raw = analyze_coin(coin, max_lag_hours=MAX_LAG_HOURS, train_frac=TRAIN_FRAC)

    best_lag, correlation, corr_pvalue = best_signal_from(raw)
    granger_pvalue = granger_pvalue_from(raw)
    walk_forward = _out_of_sample_pearson(df, best_lag)
    signal_strength = signal_strength_from(correlation)
    confidence = confidence_from(
        sample_size, granger_pvalue, walk_forward, correlation
    )
    summary = build_summary(
        coin,
        sample_size,
        data_window,
        best_lag,
        correlation,
        granger_pvalue,
        confidence,
    )

    return AnalysisResult(
        coin=coin,
        generated_at=generated_at,
        sample_size=sample_size,
        current_samples=sample_size,
        data_window_hours=data_window,
        best_lag=best_lag,
        correlation=correlation,
        correlation_pvalue=corr_pvalue,
        granger_pvalue=granger_pvalue,
        walk_forward_score=walk_forward,
        signal_strength=signal_strength,
        confidence=confidence,
        summary=summary,
    )


def store_result(result: AnalysisResult) -> int | None:
    """Append the run to analysis_results. Never overwrites previous rows.
    Insufficient-data runs are not stored (they carry no statistics)."""
    if result.status != "ok":
        return None
    session = get_session()
    try:
        row = AnalysisResultRow(
            coin=result.coin,
            generated_at=datetime.fromisoformat(result.generated_at),
            sample_size=result.sample_size,
            best_lag=result.best_lag,
            correlation=result.correlation,
            correlation_pvalue=result.correlation_pvalue,
            granger_pvalue=result.granger_pvalue,
            walk_forward_score=result.walk_forward_score,
            signal_strength=result.signal_strength,
            confidence=result.confidence,
            summary=result.summary,
        )
        session.add(row)
        session.commit()
        return row.id
    finally:
        session.close()


def _label(value, precision: int) -> str:
    if value is None:
        return "N/A"
    return f"{value:,.{precision}f}"


def _lag_label(lag) -> str:
    if lag is None:
        return "None detected"
    if lag > 0:
        return f"+{lag} Hours"
    return f"{lag} Hours"


def _render_markdown(result: AnalysisResult) -> str:
    d = asdict(result)
    return (
        "# AlphaChatter Research Report\n\n"
        f"{result.summary}\n\n"
        "---\n"
        "## Statistics\n\n"
        f"- Status: {d['status']}\n"
        f"- Generated: {d['generated_at']}\n"
        f"- Walk-forward score: {_label(d['walk_forward_score'], 4)}\n"
        f"- Signal strength: {d['signal_strength']}\n"
        f"- Required samples: {d['required_samples']}\n"
    )


def export_reports(result: AnalysisResult) -> list[Path]:
    """Write reports/{COIN}_{YYYY-MM-DD}.{json,csv,md} after every run."""
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    date = result.generated_at[:10]
    base = REPORTS_DIR / f"{result.coin}_{date}"
    d = asdict(result)

    json_path = base.with_suffix(".json")
    json_path.write_text(json.dumps(d, indent=2, default=str), encoding="utf-8")

    csv_path = base.with_suffix(".csv")
    fieldnames = [
        "coin",
        "generated_at",
        "sample_size",
        "best_lag",
        "correlation",
        "correlation_pvalue",
        "granger_pvalue",
        "walk_forward_score",
        "signal_strength",
        "confidence",
        "status",
        "summary",
    ]
    with open(csv_path, "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerow({k: d.get(k, "") for k in fieldnames})

    md_path = base.with_suffix(".md")
    md_path.write_text(_render_markdown(result), encoding="utf-8")

    return [json_path, csv_path, md_path]


def resolve_targets(targets: list[str]) -> list[str]:
    settings = get_settings()
    if any(t.upper() == "ALL" for t in targets):
        return settings.coin_list
    return [t.upper() for t in targets]


def run_pipeline(coins: list[str]) -> None:
    generated_at = utc_now_iso()
    for coin in coins:
        print(f"Analyzing {coin}...")
        try:
            df = _load_series(coin)
            result = run_coin(coin, df, generated_at)
        except Exception as exc:
            print(f"  -> {coin} FAILED: {type(exc).__name__}: {exc}")
            continue

        row_id = store_result(result)
        paths = export_reports(result)

        print(f"  -> status={result.status} samples={result.sample_size} "
              f"required={REQUIRED_SAMPLES}")
        if result.status == "ok":
            print(f"  -> best_lag={_lag_label(result.best_lag)} "
                  f"correlation={_label(result.correlation, 2)} "
                  f"granger_p={_label(result.granger_pvalue, 3)} "
                  f"walk_forward={_label(result.walk_forward_score, 4)} "
                  f"confidence={result.confidence} "
                  f"stored_id={row_id}")
        for p in paths:
            print(f"  -> exported {p.name}")
    print("Analysis pipeline complete.")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Run the AlphaChatter analysis pipeline for one or all coins."
    )
    parser.add_argument(
        "targets",
        nargs="+",
        help="Coin symbol(s) (BTC, ETH, SOL, XRP, DOGE) or ALL for every tracked coin.",
    )
    args = parser.parse_args()

    coins = resolve_targets(args.targets)
    run_pipeline(coins)


if __name__ == "__main__":
    main()