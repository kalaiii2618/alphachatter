"""Aggregate per-post sentiment scores into hourly, volume-weighted rows.

For each coin and each UTC hour with at least one scored post, compute:
    mean_sentiment  - simple mean of signed scores (-1..+1) for that hour
    post_count      - number of posts that hour (the "volume")
    bullish_ratio   - fraction of posts labeled bullish

Volume is stored alongside the mean so downstream correlation analysis can
weight by it (an hour with 500 posts should count for more than an hour
with 2 posts).
"""

from collections import defaultdict
from datetime import datetime, timezone

from sqlalchemy import select

from app.db.models import HourlySentiment, RawPost, SentimentScore
from app.db.session import get_session


def _floor_to_hour(dt: datetime) -> datetime:
    # Convert to UTC BEFORE truncating. dt.replace(tzinfo=...) only relabels
    # the wall clock, so with a non-UTC DB session timezone every bucket would
    # be shifted forward by the session offset (observed: +5h30, producing
    # buckets in the future). astimezone() converts the instant correctly.
    return dt.astimezone(timezone.utc).replace(minute=0, second=0, microsecond=0)


def rebuild_hourly_sentiment(coins: list[str]) -> int:
    """Recompute hourly_sentiment for the given coins from scratch.

    Simple/idempotent approach for V1: delete and rebuild rather than
    incrementally updating. Fine at this data volume; revisit if it becomes
    slow.

    Returns the number of hourly_sentiment rows written.
    Raises on any DB or query error (callers see a non-zero exit code).
    """
    session = get_session()
    rows_written = 0
    now = datetime.now(timezone.utc)

    try:
        for coin in coins:
            session.query(HourlySentiment).filter_by(coin=coin).delete()

            results = (
                session.execute(
                    select(RawPost.created_at, SentimentScore.score, SentimentScore.label)
                    .join(SentimentScore, RawPost.id == SentimentScore.post_id)
                    .where(RawPost.coin == coin)
                )
                .all()
            )

            buckets: dict[datetime, list[tuple[float, str]]] = defaultdict(list)
            for created_at, score, label in results:
                hour = _floor_to_hour(created_at)
                buckets[hour].append((score, label))

            for hour, entries in buckets.items():
                scores = [s for s, _ in entries]
                bullish_count = sum(1 for _, lbl in entries if lbl == "bullish")

                session.add(
                    HourlySentiment(
                        coin=coin,
                        hour=hour,
                        mean_sentiment=sum(scores) / len(scores),
                        post_count=len(entries),
                        bullish_ratio=bullish_count / len(entries),
                        last_aggregated_at=now,
                    )
                )
                rows_written += 1

        session.commit()
    finally:
        session.close()

    return rows_written


if __name__ == "__main__":
    from app.config import get_settings

    settings = get_settings()
    n = rebuild_hourly_sentiment(settings.coin_list)
    print(f"Wrote {n} hourly_sentiment rows.")