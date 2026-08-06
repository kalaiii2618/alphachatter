"""Score unscored posts with FinBERT (ProsusAI/finbert, local, free).

Loads the model once at process start, then runs inference over every
raw_posts row that does not yet have a sentiment_scores row. Writes one
SentimentScore per post; the aggregator (app/analysis/aggregate.py) then
rolls these up into hourly_sentiment.

Label mapping:
    FinBERT "positive" -> bullish  (+1.0)
    FinBERT "negative" -> bearish  (-1.0)
    FinBERT "neutral"  -> neutral  ( 0.0)

Run: python -m app.sentiment.finbert_scorer
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from app.db.models import RawPost, SentimentScore
from app.db.session import get_session

LABEL_MAP = {
    "positive": ("bullish", 1.0),
    "negative": ("bearish", -1.0),
    "neutral": ("neutral", 0.0),
}

MODEL_NAME = "ProsusAI/finbert"


def _score_posts(session, posts):
    from transformers import pipeline

    scorer = pipeline("sentiment-analysis", model=MODEL_NAME, truncation=True, max_length=512)

    scored = 0
    for post in posts:
        result = scorer(post.body)[0]
        label, score = LABEL_MAP.get(result["label"].lower(), ("neutral", 0.0))
        session.add(
            SentimentScore(
                post_id=post.id,
                label=label,
                score=score,
                confidence=float(result.get("score", 0.0)),
                model_name="finbert",
            )
        )
        scored += 1
    session.commit()
    return scored


def score_unscored_posts() -> int:
    session = get_session()
    try:
        posts = (
            session.query(RawPost)
            .filter(~RawPost.id.in_(session.query(SentimentScore.post_id)))
            .order_by(RawPost.created_at)
            .all()
        )
        if not posts:
            return 0
        return _score_posts(session, posts)
    finally:
        session.close()


if __name__ == "__main__":
    n = score_unscored_posts()
    print(f"Scored {n} posts.")