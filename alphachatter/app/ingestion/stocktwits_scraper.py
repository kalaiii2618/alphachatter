"""Fetch recent StockTwits messages for the tracked coins.

Uses the public (no-auth) StockTwits stream endpoint per symbol. Each
message becomes a raw_posts row with source="stocktwits"; the native
bullish/bearish tag from StockTwits is stored in native_sentiment_label
for later comparison against our FinBERT scoring.

Interface (used by scripts/run_ingestion.py):
    scrape_stocktwits() -> int   (number of NEW posts stored)
"""

from datetime import datetime, timezone

import requests

from app.config import get_settings
from app.db.models import RawPost
from app.db.session import get_session


def _symbol_for(coin: str) -> str:
    return f"{coin}.X"


def _fetch_stream(settings, symbol: str) -> list[dict]:
    url = f"{settings.stocktwits_base_url}/streams/symbol/{symbol}.json"
    resp = requests.get(url, timeout=30)
    resp.raise_for_status()
    return resp.json().get("messages", [])


def _post_url(coin: str, message_id: str) -> str:
    return f"https://stocktwits.com/symbol/{coin}/{message_id}"


def scrape_stocktwits() -> int:
    settings = get_settings()
    session = get_session()
    new_posts = 0
    try:
        for coin in settings.coin_list:
            try:
                messages = _fetch_stream(settings, _symbol_for(coin))
            except Exception as exc:
                print(f"  -> {coin} stream failed: {type(exc).__name__}: {exc}")
                continue

            existing = {
                pid for (pid,) in session.query(RawPost.source_post_id)
                .filter_by(source="stocktwits", coin=coin).all()
            }

            for msg in messages:
                post_id = str(msg.get("id"))
                if post_id in existing:
                    continue
                sentiment = msg.get("entities", {}).get("sentiment", {}) or {}
                basic = (sentiment.get("basic") or "").lower()
                label = basic if basic in ("bullish", "bearish") else None
                created_at = datetime.fromtimestamp(msg.get("created_at", 0), tz=timezone.utc)

                session.add(
                    RawPost(
                        source="stocktwits",
                        source_post_id=post_id,
                        coin=coin,
                        author=(msg.get("user") or {}).get("username"),
                        body=msg.get("body") or "",
                        url=_post_url(coin, post_id),
                        created_at=created_at,
                        native_sentiment_label=label,
                    )
                )
                existing.add(post_id)
                new_posts += 1
        session.commit()
    finally:
        session.close()
    return new_posts


if __name__ == "__main__":
    print(f"{scrape_stocktwits()} new posts")