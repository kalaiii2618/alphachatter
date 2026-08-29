"""Fetch recent Hacker News stories for the tracked coins.

Uses the public Algolia HN Search API (free, keyless, no signup). Each
matched story becomes a raw_posts row with source="hn"; HN only exposes
the story *title* (not the full article text), which is treated the same
way as StockTwits' short posts.

Because Algolia's default typo tolerance treats short tickers loosely
("DOGE" matches any 4-letter-ish title, "SOL" matches "solar"/"solution"),
each coin is searched using its natural-language keyword and every hit is
re-verified in Python against a per-coin token alias list before being
stored. This keeps the stored rows genuinely about the coin.

Interface (used by scripts/run_ingestion.py):
    scrape_hn() -> int   (number of NEW posts stored)
"""

from datetime import datetime, timezone
from time import sleep

import requests

from app.config import get_settings
from app.db.models import RawPost
from app.db.session import get_session

# Per-coin search keyword passed to the Algolia `query` param. The
# full name is used instead of the bare ticker to sidestep Algolia's
# typo-tolerant fuzzy matches on short tokens.
HN_QUERY_KEYWORD = {
    "BTC": "Bitcoin",
    "ETH": "Ethereum",
    "XRP": "XRP",
    "SOL": "Solana",
    "DOGE": "DOGE",
}

# Per-coin token aliases. A hit is only accepted when at least one alias
# appears in its title (case-insensitive), guaranteeing the stored row is
# actually about the coin and not an Algolia fuzzy match.
HN_COIN_ALIASES = {
    "BTC": ("btc", "bitcoin"),
    "ETH": ("eth", "ethereum"),
    "XRP": ("xrp", "ripple"),
    "SOL": ("solana",),
    "DOGE": ("doge", "dogecoin"),
}

HN_BASE_URL = "https://hn.algolia.com/api/v1"
HN_ITEM_URL = "https://news.ycombinator.com/item?id={object_id}"

# Respectful throttling even though the public Algolia HN proxy is
# effectively generous with rate limits.
REQUEST_DELAY_SECONDS = 2.0
RETRY_ATTEMPTS = 3
RETRY_BACKOFF_SECONDS = (2.0, 4.0, 6.0)


def _item_url(object_id) -> str:
    return HN_ITEM_URL.format(object_id=object_id)


def _fetch_recent(settings, coin: str, since: int) -> list[dict]:
    """Fetch recent story hits for a coin, with retry/backoff on failure.

    Returns the raw Algolia `hits` list (possibly empty). Raises on a
    non-200 response after all retries are exhausted.
    """
    params = {
        "query": HN_QUERY_KEYWORD[coin],
        "tags": "story",
        "restrictSearchableAttributes": "title",
        "numericFilters": f"created_at_i>{since}",
        "hitsPerPage": 100,
    }
    url = f"{HN_BASE_URL}/search"
    last_error = None
    for attempt, backoff in enumerate(RETRY_BACKOFF_SECONDS, start=1):
        try:
            resp = requests.get(url, params=params, timeout=30)
            if resp.status_code == 200:
                return resp.json().get("hits") or []
            last_error = (
                f"HTTP {resp.status_code}: "
                f"{resp.text[:200] if resp.text else 'empty body'}"
            )
        except requests.RequestException as exc:
            last_error = f"{type(exc).__name__}: {exc}"
        if attempt < RETRY_ATTEMPTS:
            sleep(backoff)
    raise RuntimeError(f"Algolia request failed after {RETRY_ATTEMPTS} attempts: {last_error}")


def _title_matches(coin: str, title: str) -> bool:
    lowered = (title or "").lower()
    return any(token in lowered for token in HN_COIN_ALIASES[coin])


def _parse_created_at_i(created_at_i) -> datetime:
    return datetime.fromtimestamp(int(created_at_i), tz=timezone.utc)


def scrape_hn() -> int:
    settings = get_settings()
    session = get_session()
    new_posts = 0
    existing = {
        pid
        for (pid,) in session.query(RawPost.source_post_id)
        .filter(RawPost.source == "hn")
        .all()
    }
    try:
        for coin in settings.coin_list:
            # Since-window: only fetch stories newer than the newest one we
            # already know about for this coin. Fall back to the last 24h on
            # the very first run for a coin.
            newest = (
                session.query(RawPost.created_at)
                .filter(RawPost.source == "hn", RawPost.coin == coin)
                .order_by(RawPost.created_at.desc())
                .first()
            )
            if newest and newest[0] is not None:
                since = int(newest[0].timestamp())
            else:
                since = int(
                    datetime.now(timezone.utc).timestamp() - 24 * 60 * 60
                )

            try:
                hits = _fetch_recent(settings, coin, since)
            except Exception as exc:
                print(f"  -> {coin} HN search failed: {type(exc).__name__}: {exc}")
                continue

            for hit in hits:
                object_id = str(hit.get("objectID") or "")
                if not object_id or object_id in existing:
                    continue
                title = (hit.get("title") or "").strip()
                if not title or not _title_matches(coin, title):
                    continue
                created_at_i = hit.get("created_at_i")
                if created_at_i is None:
                    continue

                existing.add(object_id)
                session.add(
                    RawPost(
                        source="hn",
                        source_post_id=object_id,
                        coin=coin,
                        author=hit.get("author"),
                        body=title,
                        url=_item_url(object_id),
                        created_at=_parse_created_at_i(created_at_i),
                    )
                )
                new_posts += 1

            sleep(REQUEST_DELAY_SECONDS)
        session.commit()
    finally:
        session.close()
    return new_posts


if __name__ == "__main__":
    print(f"{scrape_hn()} new posts")