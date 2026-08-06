"""Test whether sentiment leads, lags, or has no relationship with price.

Method
------
For a given coin, build two aligned hourly time series:
    sentiment[t]   - mean_sentiment from hourly_sentiment
    return[t]      - log return of close price from price_candles

Then for lags in [-max_lag_hours, +max_lag_hours]:
    - positive lag k: does sentiment[t] correlate with return[t+k]?
      (sentiment leading price by k hours)
    - negative lag k: does sentiment[t] correlate with return[t+k]
      where k is negative, i.e. sentiment following price)

We report Pearson correlation at each lag AND a Granger causality test
(does past sentiment help predict future returns beyond what past returns
alone predict?).

Statistical safeguards (this is the part that keeps the result honest)
-----------------------------------------------------------------------
1. Multiple-comparison correction: testing ~48 lags is 48 hypothesis tests.
   We apply Benjamini-Hochberg (BH) correction to the p-values so we don't
   report a "significant" lag that's really just noise from testing many
   lags (the same discipline used in quant-platform's factor validation).
2. Walk-forward split: correlation is computed on a training window, and
   ANY lag that looks significant is re-checked on a held-out window before
   being reported as a finding. A lag that doesn't replicate out-of-sample
   is reported as "not replicated," not as a real signal.
3. We always report the null result plainly if nothing survives both
   checks - that is a valid finding, not a failure of the pipeline.

Run: python -m app.analysis.correlation --coin BTC --max-lag-hours 24
"""

import argparse
import json
from dataclasses import dataclass, asdict

import numpy as np
import pandas as pd
from scipy import stats
from statsmodels.stats.multitest import multipletests
from statsmodels.tsa.stattools import grangercausalitytests

from app.db.models import HourlySentiment, PriceCandle
from app.db.session import get_session


@dataclass
class LagResult:
    lag_hours: int
    pearson_r: float
    p_value: float
    p_value_bh_corrected: float
    significant_after_correction: bool
    replicated_out_of_sample: bool


def _load_series(coin: str) -> pd.DataFrame:
    session = get_session()
    try:
        sentiment_rows = (
            session.query(HourlySentiment)
            .filter_by(coin=coin)
            .order_by(HourlySentiment.hour)
            .all()
        )
        price_rows = (
            session.query(PriceCandle)
            .filter_by(coin=coin)
            .order_by(PriceCandle.open_time)
            .all()
        )
    finally:
        session.close()

    sentiment_df = pd.DataFrame(
        [{"hour": r.hour, "sentiment": r.mean_sentiment, "volume": r.post_count} for r in sentiment_rows]
    ).set_index("hour")
    price_df = pd.DataFrame(
        [{"hour": r.open_time, "close": r.close} for r in price_rows]
    ).set_index("hour")

    df = sentiment_df.join(price_df, how="inner").sort_index()
    df["log_return"] = np.log(df["close"]).diff()
    df = df.dropna()
    return df


def _pearson_at_lag(df: pd.DataFrame, lag: int) -> tuple[float, float]:
    """lag > 0: sentiment[t] vs return[t+lag] (sentiment leads).
    lag < 0: sentiment[t] vs return[t+lag] (sentiment follows / reactive).
    """
    shifted_return = df["log_return"].shift(-lag)
    aligned = pd.DataFrame({"sentiment": df["sentiment"], "return": shifted_return}).dropna()
    if len(aligned) < 10:
        return float("nan"), float("nan")
    r, p = stats.pearsonr(aligned["sentiment"], aligned["return"])
    return r, p


def analyze_coin(coin: str, max_lag_hours: int = 24, train_frac: float = 0.7) -> dict:
    df = _load_series(coin)
    if len(df) < 50:
        return {
            "coin": coin,
            "status": "insufficient_data",
            "n_hours": len(df),
            "message": "Need more history before results are meaningful (aim for 2+ weeks of hourly data).",
        }

    split_idx = int(len(df) * train_frac)
    train_df, test_df = df.iloc[:split_idx], df.iloc[split_idx:]

    lags = list(range(-max_lag_hours, max_lag_hours + 1))
    train_results = []
    for lag in lags:
        r, p = _pearson_at_lag(train_df, lag)
        train_results.append((lag, r, p))

    p_values = [p for _, _, p in train_results if not np.isnan(p)]
    if p_values:
        reject, p_corrected, _, _ = multipletests(p_values, alpha=0.05, method="fdr_bh")
    else:
        reject, p_corrected = [], []

    corrected_map = {}
    idx = 0
    for lag, r, p in train_results:
        if np.isnan(p):
            continue
        corrected_map[lag] = (p_corrected[idx], bool(reject[idx]))
        idx += 1

    lag_results = []
    for lag, r, p in train_results:
        p_bh, significant = corrected_map.get(lag, (float("nan"), False))
        replicated = False
        if significant:
            r_test, p_test = _pearson_at_lag(test_df, lag)
            replicated = (not np.isnan(p_test)) and p_test < 0.05 and (r_test * r > 0)

        lag_results.append(
            LagResult(
                lag_hours=lag,
                pearson_r=round(r, 4) if not np.isnan(r) else None,
                p_value=round(p, 4) if not np.isnan(p) else None,
                p_value_bh_corrected=round(p_bh, 4) if not np.isnan(p_bh) else None,
                significant_after_correction=significant,
                replicated_out_of_sample=replicated,
            )
        )

    confirmed = [lr for lr in lag_results if lr.significant_after_correction and lr.replicated_out_of_sample]

    # Granger causality on the full series as a secondary check, using the
    # best replicated lag if there is one, else a default of 1 hour.
    granger_summary = None
    try:
        gc_lag = confirmed[0].lag_hours if confirmed else 1
        gc_lag = max(1, abs(gc_lag))
        gc_data = df[["log_return", "sentiment"]].dropna()
        gc_test = grangercausalitytests(gc_data, maxlag=[gc_lag], verbose=False)
        granger_summary = {
            "lag_tested": gc_lag,
            "f_p_value": round(gc_test[gc_lag][0]["ssr_ftest"][1], 4),
        }
    except Exception as exc:  # statsmodels can raise on short/degenerate series
        granger_summary = {"error": str(exc)}

    return {
        "coin": coin,
        "status": "ok",
        "n_hours": len(df),
        "train_hours": len(train_df),
        "test_hours": len(test_df),
        "lags": [asdict(lr) for lr in lag_results],
        "confirmed_signals": [asdict(lr) for lr in confirmed],
        "granger_causality": granger_summary,
        "conclusion": (
            f"No lag survived both multiple-comparison correction and out-of-sample "
            f"replication for {coin} — no reliable predictive signal found in this window."
            if not confirmed
            else (
                f"Sentiment at lag {confirmed[0].lag_hours}h shows a replicated relationship "
                f"with returns (r={confirmed[0].pearson_r}). Treat as preliminary; "
                f"re-test as more data accumulates."
            )
        ),
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--coin", required=True)
    parser.add_argument("--max-lag-hours", type=int, default=24)
    args = parser.parse_args()

    result = analyze_coin(args.coin, max_lag_hours=args.max_lag_hours)
    print(json.dumps(result, indent=2, default=str))


if __name__ == "__main__":
    main()