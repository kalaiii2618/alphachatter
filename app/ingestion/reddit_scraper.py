"""Fetch recent Reddit posts for the tracked coins via PRAW.

Requires free Reddit API credentials (client id/secret) in .env. Each
submission becomes a raw_posts row with source="reddit". Reddit has no
native sentiment tag, so native_sentiment_label stays NULL (FinBERT
scoring is the source of truth for Reddit posts).

Interface (used by scripts/run_ingestion.py):
    scrape_reddit() -> int   (number of NEW posts stored)
"""

from datetime import datetime, timezone

import praw

from app.config import get_settings
from app.db.models import RawPost
from app.db.session import get_session

SUBREDDITS = {
    "BTC": ["Bitcoin", "CryptoCurrency"],
    "ETH": ["ethereum", "CryptoCurrency"],
    "SOL": ["solana", "CryptoCurrency"],
    "XRP": ["XRP", "CryptoCurrency"],
    "DOGE": ["dogecoin", "CryptoCurrency"],
}


def _subreddit_for(coin: str) -> str:
    return SUBREDDITS.get(coin, ["CryptoCurrency"])[0]


def _reddit_client(settings):
    return praw.Reddit(
        client_id=settings.reddit_client_id,
        client_secret=settings.reddit_client_secret,
        user_agent=settings.reddit_user_agent,
    )


def scrape_reddit() -> int:
    settings = get_settings()
    reddit = _reddit_client(settings)
    session = get_session()
    new_posts = 0
    try:
        for coin in settings.coin_list:
            existing = {
                pid for (pid,) in session.query(RawPost.source_post_id)
                .filter_by(source="reddit", coin=coin).all()
            }
            subreddit = reddit.subreddit(_subreddit_for(coin))
            for submission in subreddit.new(limit=50):
                post_id = submission.id
                if post_id in existing:
                    continue
                body = (submission.selftext or "").strip()
                if not body:
                    continue
                created_at = datetime.fromtimestamp(submission.created_utc, tz=timezone.utc)

                session.add(
                    RawPost(
                        source="reddit",
                        source_post_id=post_id,
                        coin=coin,
                        author=getattr(submission.author, "name", None),
                        body=body,
                        url=f"https://www.reddit.com{submission.permalink}",
                        created_at=created_at,
                        native_sentiment_label=None,
                    )
                )
                existing.add(post_id)
                new_posts += 1
        session.commit()
    finally:
        session.close()
    return new_posts


if __name__ == "__main__":
    print(f"{scrape_reddit()} new posts")