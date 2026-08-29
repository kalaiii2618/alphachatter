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


# Cloudflare serves 403 challenge pages to the default `python-requests/*`
# User-Agent. A standard desktop browser UA is required; no other
# workarounds are used (no IP rotation, no headless browsers).
BROWSER_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
)


def _symbol_for(coin: str) -> str:
    return f"{coin}.X"


def _parse_created_at(raw) -> datetime:
    if isinstance(raw, (int, float)):
        return datetime.fromtimestamp(raw, tz=timezone.utc)
    return datetime.fromisoformat(str(raw).replace("Z", "+00:00"))


def _fetch_stream(settings, symbol: str) -> list[dict]:
    url = f"{settings.stocktwits_base_url}/streams/symbol/{symbol}.json"
    resp = requests.get(
        url, headers={"User-Agent": BROWSER_USER_AGENT}, timeout=30
    )
    resp.raise_for_status()
    return resp.json().get("messages", [])


def _post_url(coin: str, message_id: str) -> str:
    return f"https://stocktwits.com/symbol/{coin}/{message_id}"


def scrape_stocktwits() -> int:
    settings = get_settings()
    session = get_session()
    new_posts = 0
    # Dedup across ALL stocktwits posts, maintained in memory as we go: a post
    # tagging several symbols appears in each coin stream, and the unique
    # constraint uq_source_post is (source, source_post_id) globally, so the
    # set must be shared across coins and updated on every insert.
    existing = {
        pid
        for (pid,) in session.query(RawPost.source_post_id)
        .filter(RawPost.source == "stocktwits")
        .all()
    }
    try:
        for coin in settings.coin_list:
            try:
                messages = _fetch_stream(settings, _symbol_for(coin))
            except Exception as exc:
                print(f"  -> {coin} stream failed: {type(exc).__name__}: {exc}")
                continue

            for msg in messages:
                post_id = str(msg.get("id"))
                if post_id in existing:
                    continue
                sentiment = msg.get("entities", {}).get("sentiment", {}) or {}
                basic = (sentiment.get("basic") or "").lower()
                label = basic if basic in ("bullish", "bearish") else None
                created_at = _parse_created_at(msg.get("created_at", 0))

                existing.add(post_id)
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