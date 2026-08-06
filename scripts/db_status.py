"""Daily row-count / progress check.

Prints total rows and oldest/newest timestamps per table, plus per-coin
hourly_sentiment coverage (the metric that matters for the 50-hour
analyze_coin() threshold). Read-only; safe to run any time.

Usage:
    python scripts/db_status.py
"""

import sys
from pathlib import Path

# Allow running as a plain script from the scripts/ dir.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import func

from app.db.models import AnalysisResult, HourlySentiment, PriceCandle, RawPost, SentimentScore
from app.db.session import get_session

TABLES = [
    ("raw_posts", RawPost, RawPost.created_at),
    ("price_candles", PriceCandle, PriceCandle.open_time),
    ("sentiment_scores", SentimentScore, SentimentScore.scored_at),
    ("hourly_sentiment", HourlySentiment, HourlySentiment.hour),
    ("analysis_results", AnalysisResult, AnalysisResult.generated_at),
]


def _fmt(dt) -> str:
    if dt is None:
        return "-"
    dt = dt.replace(microsecond=0) if dt.microsecond else dt
    return dt.isoformat()


def main() -> None:
    session = get_session()
    try:
        print(f"{'table':<18}{'rows':>8}  {'oldest':<30}{'newest':<30}")
        print("-" * 88)
        for name, model, ts_col in TABLES:
            total, mn, mx = session.query(func.count(), func.min(ts_col), func.max(ts_col)).one()
            print(f"{name:<18}{total:>8}  {_fmt(mn):<30}{_fmt(mx):<30}")

        print()
        print("raw_posts by source:")
        for source, count in session.query(RawPost.source, func.count()).group_by(RawPost.source).all():
            print(f"  {source:<12}{count:>6}")

        print()
        print("hourly_sentiment coverage per coin (hours with scored posts):")
        for coin, hours in (
            session.query(HourlySentiment.coin, func.count())
            .group_by(HourlySentiment.coin)
            .order_by(HourlySentiment.coin)
            .all()
        ):
            print(f"  {coin:<6}{hours:>4}")

        hours_needed = 50 - session.query(func.count(HourlySentiment.id)).filter_by(coin="BTC").scalar()
        print()
        if hours_needed > 0:
            print(f"BTC needs ~{hours_needed} more hourly_sentiment rows to cross the 50-hour analyze threshold.")
        else:
            print("BTC has >= 50 hourly_sentiment rows: analyze_coin() threshold satisfied.")
    finally:
        session.close()


if __name__ == "__main__":
    main()