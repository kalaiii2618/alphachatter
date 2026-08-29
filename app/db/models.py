"""SQLAlchemy ORM models.

Tables:
    raw_posts        - every scraped social post, deduplicated by source+post_id
    price_candles    - OHLCV candles per coin per hour (CoinGecko)
    sentiment_scores - per-post sentiment score from FinBERT
    hourly_sentiment - aggregated, volume-weighted sentiment per coin per hour
    analysis_results - append-only store of completed analyses (never overwritten)
    system_health    - append-only store of every health-check component result
    pipeline_metrics - growth snapshot of table row counts (for tracking)
    system_alerts    - append-only store of generated alerts (no integrations yet)
"""

from datetime import datetime, timezone

from sqlalchemy import (
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class RawPost(Base):
    __tablename__ = "raw_posts"
    __table_args__ = (
        UniqueConstraint("source", "source_post_id", name="uq_source_post"),
        Index("ix_raw_posts_coin_time", "coin", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    source: Mapped[str] = mapped_column(String(32))  # "reddit" | "stocktwits"
    source_post_id: Mapped[str] = mapped_column(String(128))
    coin: Mapped[str] = mapped_column(String(16))  # e.g. "BTC"
    author: Mapped[str] = mapped_column(String(128), nullable=True)
    body: Mapped[str] = mapped_column(Text)
    url: Mapped[str] = mapped_column(String(512), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    # StockTwits provides a native bullish/bearish tag; store it if present,
    # separate from our own FinBERT scoring, so we can compare the two later.
    native_sentiment_label: Mapped[str] = mapped_column(String(16), nullable=True)

    sentiment_score: Mapped["SentimentScore"] = relationship(
        back_populates="post", uselist=False
    )


class PriceCandle(Base):
    __tablename__ = "price_candles"
    __table_args__ = (
        UniqueConstraint("coin", "open_time", name="uq_coin_candle_time"),
        Index("ix_price_candles_coin_time", "coin", "open_time"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    coin: Mapped[str] = mapped_column(String(16))
    open_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    open: Mapped[float] = mapped_column(Float)
    high: Mapped[float] = mapped_column(Float)
    low: Mapped[float] = mapped_column(Float)
    close: Mapped[float] = mapped_column(Float)
    volume: Mapped[float] = mapped_column(Float)


class SentimentScore(Base):
    __tablename__ = "sentiment_scores"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    post_id: Mapped[int] = mapped_column(ForeignKey("raw_posts.id"), unique=True)
    label: Mapped[str] = mapped_column(String(16))  # "bullish" | "bearish" | "neutral"
    score: Mapped[float] = mapped_column(Float)  # signed, -1 (bearish) to +1 (bullish)
    confidence: Mapped[float] = mapped_column(Float)
    model_name: Mapped[str] = mapped_column(String(64), default="finbert")
    scored_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    post: Mapped["RawPost"] = relationship(back_populates="sentiment_score")


class HourlySentiment(Base):
    """Volume-weighted aggregate sentiment per coin per hour."""

    __tablename__ = "hourly_sentiment"
    __table_args__ = (UniqueConstraint("coin", "hour", name="uq_coin_hour"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    coin: Mapped[str] = mapped_column(String(16))
    hour: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    mean_sentiment: Mapped[float] = mapped_column(Float)  # volume-weighted mean, -1..+1
    post_count: Mapped[int] = mapped_column(Integer)
    bullish_ratio: Mapped[float] = mapped_column(Float)  # fraction of posts labeled bullish
    last_aggregated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class AnalysisResult(Base):
    """One completed analysis run per coin, stored append-only.

    Inserted by scripts/run_analysis.py after every successful analysis;
    previous rows are never updated or overwritten, so the table doubles as
    the history served by the API endpoints.
    """

    __tablename__ = "analysis_results"
    __table_args__ = (
        Index("ix_analysis_results_coin_generated", "coin", "generated_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    coin: Mapped[str] = mapped_column(String(16))
    generated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    sample_size: Mapped[int] = mapped_column(Integer)  # aligned hourly samples used
    best_lag: Mapped[int | None] = mapped_column(Integer, nullable=True)  # hours, + = sentiment leads
    correlation: Mapped[float | None] = mapped_column(Float, nullable=True)  # Pearson r at best lag
    correlation_pvalue: Mapped[float | None] = mapped_column(Float, nullable=True)  # BH-corrected
    granger_pvalue: Mapped[float | None] = mapped_column(Float, nullable=True)
    walk_forward_score: Mapped[float | None] = mapped_column(Float, nullable=True)  # out-of-sample r at best lag
    signal_strength: Mapped[str] = mapped_column(String(16))  # none|negligible|weak|moderate|strong
    confidence: Mapped[str] = mapped_column(String(16))  # low|medium|high
    summary: Mapped[str] = mapped_column(Text)  # programmatically generated research summary
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


class SystemHealth(Base):
    """One row per component per health-check run. Append-only; never updated.

    Written by scripts/health_check.py on every run (scheduled hourly).
    Serves GET /system/health (read-only).
    """

    __tablename__ = "system_health"
    __table_args__ = (Index("ix_system_health_checked_at", "checked_at"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    checked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    component: Mapped[str] = mapped_column(String(64))  # e.g. "Database", "Binance"
    status: Mapped[str] = mapped_column(String(16))  # "PASS" | "WARNING" | "ERROR"
    message: Mapped[str] = mapped_column(Text)
    duration_ms: Mapped[float] = mapped_column(Float)


class PipelineMetric(Base):
    """Row-count snapshot of every pipeline table at a point in time.

    Written by scripts/health_check.py once per run; rows_added is the
    delta against the previous snapshot, enabling growth tracking.
    Serves GET /system/metrics (read-only).
    """

    __tablename__ = "pipeline_metrics"
    __table_args__ = (Index("ix_pipeline_metrics_recorded_at", "recorded_at"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    recorded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    raw_posts: Mapped[int] = mapped_column(Integer)
    price_candles: Mapped[int] = mapped_column(Integer)
    sentiment_scores: Mapped[int] = mapped_column(Integer)
    hourly_sentiment: Mapped[int] = mapped_column(Integer)
    analysis_results: Mapped[int] = mapped_column(Integer)
    rows_added: Mapped[int] = mapped_column(Integer)  # total delta vs previous snapshot
    runtime_ms: Mapped[float] = mapped_column(Float)  # time to snapshot + store


class SystemAlert(Base):
    """Append-only store of generated alerts.

    Written by scripts/check_alerts.py. A new row is only inserted when no
    *open* alert of the same type exists, so a persistent condition is not
    re-alerted every run. No notification integrations yet.
    Serves GET /system/alerts (read-only).
    """

    __tablename__ = "system_alerts"
    __table_args__ = (Index("ix_system_alerts_created_at", "created_at"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    alert_type: Mapped[str] = mapped_column(String(64))  # e.g. "stale_ingestion"
    severity: Mapped[str] = mapped_column(String(16))  # "critical" | "warning"
    message: Mapped[str] = mapped_column(Text)
    is_open: Mapped[bool] = mapped_column(default=True)  # True until resolved manually