"""AlphaChatter data quality checks.

For every tracked coin, checks the raw/scored/aggregated data for:
    - missing hourly candles (vs. the observed price span)
    - duplicate price rows (by coin+open_time)
    - duplicate sentiment rows (by post_id)
    - missing sentiment hours (price hours without an hourly_sentiment row)
    - null sentiment scores / labels
    - outlier sentiment values (outside the signed [-1, +1] range)
    - price gaps (missing hours inside the price span)
    - timezone consistency (UTC-aligned boundaries, no future timestamps)

Produces a DataQualityReport: printed to stdout and exported as
reports/data_quality/data_quality_YYYY-MM-DD.json (append-only history)
so GET /system/data-quality can serve the latest stored report without
re-running any check on request.

Read-only over the database. Usage:
    python scripts/data_quality.py
"""

import json
import sys
from dataclasses import asdict, dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path

# Allow running as a plain script from the scripts/ dir.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import func, text, tuple_

from app.config import get_settings
from app.db.models import HourlySentiment, PriceCandle, RawPost, SentimentScore
from app.db.session import get_session
from app.monitoring.checks import PROJECT_ROOT

REPORTS_DIR = PROJECT_ROOT / "reports"
DATA_QUALITY_DIR = REPORTS_DIR / "data_quality"

UTC_OFFSET = timezone.utc.utcoffset(None)  # for boundary alignment checks


@dataclass
class Issue:
    check: str
    status: str  # PASS | WARNING | ERROR
    message: str


@dataclass
class CoinQuality:
    coin: str
    issues: list[Issue] = field(default_factory=list)

    @property
    def status(self) -> str:
        if any(i.status == "ERROR" for i in self.issues):
            return "ERROR"
        if any(i.status == "WARNING" for i in self.issues):
            return "WARNING"
        return "PASS"


@dataclass
class DataQualityReport:
    generated_at: str
    coins: list[CoinQuality] = field(default_factory=list)

    @property
    def status(self) -> str:
        if any(c.status == "ERROR" for c in self.coins):
            return "ERROR"
        if any(c.status == "WARNING" for c in self.coins):
            return "WARNING"
        return "PASS"


def _utc(dt: datetime | None) -> datetime | None:
    return dt.astimezone(timezone.utc) if dt is not None else None


def _fmt_utc(dt: datetime | None) -> str:
    return _utc(dt).isoformat() if dt else "-"


def _floor_hour(dt: datetime) -> datetime:
    return dt.replace(minute=0, second=0, microsecond=0, tzinfo=timezone.utc)


def check_price_candles(session, coin: str) -> list[Issue]:
    issues: list[Issue] = []
    rows = (
        session.query(PriceCandle.open_time)
        .filter_by(coin=coin)
        .order_by(PriceCandle.open_time)
        .all()
    )
    times = [_utc(r[0]) for r in rows]
    if not times:
        issues.append(Issue("price_candles", "WARNING", "no candle data at all"))
        return issues

    mn, mx = times[0], times[-1]
    span_hours = int((mx - mn).total_seconds() // 3600) + 1
    actual = len(times)

    # Timezone consistency: boundaries must be UTC-hour aligned.
    misaligned = [t for t in times if (t.minute, t.second, t.microsecond) != (0, 0, 0)]
    if misaligned:
        issues.append(
            Issue(
                "timezone_alignment",
                "ERROR",
                f"{len(misaligned)} candle open_time values not on a UTC hour boundary "
                f"(e.g. {_fmt_utc(misaligned[0])})",
            )
        )

    # Future timestamps.
    now = datetime.now(timezone.utc)
    future = [t for t in times if t > now + timedelta(minutes=5)]
    if future:
        issues.append(
            Issue(
                "future_timestamps",
                "ERROR",
                f"{len(future)} candles newer than now (clock skew / bad data), "
                f"newest {_fmt_utc(future[-1])}",
            )
        )

    # Missing candles: expected span vs. distinct hours present.
    hours_present = {_floor_hour(t) for t in times}
    total_hours = int((mx - mn).total_seconds() // 3600) + 1
    all_hours = {_floor_hour(mn) + timedelta(hours=i) for i in range(total_hours)}
    missing = sorted(all_hours - hours_present)
    if missing:
        issues.append(
            Issue(
                "missing_hourly_candles",
                "WARNING",
                f"{len(missing)} of {total_hours} hourly slots missing "
                f"(span {_fmt_utc(mn)} .. {_fmt_utc(mx)})",
            )
        )
    else:
        issues.append(Issue("missing_hourly_candles", "PASS", f"span fully covered ({total_hours} hours)"))
    issues.append(Issue("covered_slots", "PASS", f"{actual} candles over a {total_hours}-hour span"))

    # Price gaps: consecutive candles more than 1 hour apart.
    if len(times) > 1:
        gaps = [
            (times[i], times[i + 1])
            for i in range(len(times) - 1)
            if (times[i + 1] - times[i]) > timedelta(hours=1, minutes=30)
        ]
        if gaps:
            issues.append(
                Issue(
                    "price_gaps",
                    "WARNING",
                    f"{len(gaps)} gap(s), largest "
                    f"{(gaps[-1][1] - gaps[-1][0]).total_seconds() / 3600:.0f}h "
                    f"({_fmt_utc(gaps[-1][0])} -> {_fmt_utc(gaps[-1][1])})",
                )
            )
        else:
            issues.append(Issue("price_gaps", "PASS", "no gaps > 1h"))
    return issues


def _duplicate_count(session, model, *cols) -> int:
    """Count (col1, col2, ...) groups having more than one row."""
    duplicated = 0
    for (_, count) in (
        session.query(*cols, func.count())
        .group_by(*cols)
        .having(func.count() > 1)
        .all()
    ):
        duplicated += count - 1
    return duplicated


def check_sentiment_scores(session, coin: str) -> list[Issue]:
    issues: list[Issue] = []
    total = (
        session.query(SentimentScore.id)
        .join(RawPost, SentimentScore.post_id == RawPost.id)
        .filter(RawPost.coin == coin)
        .count()
    )
    null_scores = (
        session.query(SentimentScore.id)
        .join(RawPost, SentimentScore.post_id == RawPost.id)
        .filter(
            RawPost.coin == coin,
            (SentimentScore.score.is_(None)) | (SentimentScore.label.is_(None)),
        )
        .count()
    )
    outliers = (
        session.query(SentimentScore.id)
        .join(RawPost, SentimentScore.post_id == RawPost.id)
        .filter(
            RawPost.coin == coin,
            (SentimentScore.score < -1.0) | (SentimentScore.score > 1.0),
        )
        .count()
    )
    if null_scores:
        issues.append(Issue("null_scores", "WARNING", f"{null_scores} rows with NULL score/label"))
    else:
        issues.append(Issue("null_scores", "PASS", f"no NULL scores over {total} scored posts"))
    if outliers:
        issues.append(Issue("outlier_values", "ERROR", f"{outliers} scores outside [-1, +1]"))
    else:
        issues.append(Issue("outlier_values", "PASS", "all scores within [-1, +1]"))
    issues.append(Issue("scored_total", "PASS", f"{total} sentiment_scores for {coin}"))
    return issues


def check_sentiment_hours(session, coin: str) -> list[Issue]:
    issues: list[Issue] = []
    candle_times = [
        _utc(r[0])
        for r in session.query(PriceCandle.open_time).filter_by(coin=coin).all()
    ]
    if not candle_times:
        issues.append(Issue("missing_sentiment_hours", "WARNING", "no price data to compare against"))
        return issues
    mn, mx = candle_times[0], candle_times[-1]
    total_hours = int((mx - mn).total_seconds() // 3600) + 1
    price_hours = {
        _floor_hour(mn) + timedelta(hours=i) for i in range(total_hours)
    }
    sent_hours = {
        _utc(r[0])
        for r in session.query(HourlySentiment.hour).filter_by(coin=coin).all()
    }
    missing = sorted(price_hours - sent_hours)
    coverage = (total_hours - len(missing)) / total_hours * 100.0
    if missing:
        issues.append(
            Issue(
                "missing_sentiment_hours",
                "WARNING",
                f"{len(missing)} of {total_hours} price hours lack an hourly_sentiment row "
                f"(coverage {coverage:.0f}%)",
            )
        )
    else:
        issues.append(Issue("missing_sentiment_hours", "PASS", f"full sentiment coverage ({total_hours} hours)"))
    return issues


def check_duplicates(session, coin: str) -> list[Issue]:
    issues: list[Issue] = []
    dup_candles = _duplicate_count(
        session, PriceCandle, PriceCandle.coin, PriceCandle.open_time
    )
    if dup_candles:
        issues.append(Issue("duplicate_price_rows", "ERROR", f"{dup_candles} duplicate (coin, open_time) rows"))
    else:
        issues.append(Issue("duplicate_price_rows", "PASS", "no duplicate candle rows"))

    dup_sent = (
        session.query(SentimentScore.post_id)
        .having(func.count() > 1)
        .group_by(SentimentScore.post_id)
        .count()
    )
    if dup_sent:
        issues.append(Issue("duplicate_sentiment_rows", "ERROR", f"{dup_sent} posts scored more than once"))
    else:
        issues.append(Issue("duplicate_sentiment_rows", "PASS", "no duplicate sentiment rows"))
    return issues


def check_timezone_consistency(session) -> Issue:
    """DB-level consistency: stored rows must be timezone-aware and agree with now()."""
    now = datetime.now(timezone.utc)
    rows = session.execute(
        text(
            """
            SELECT
              (SELECT max(created_at) FROM raw_posts),
              (SELECT max(open_time) FROM price_candles),
              (SELECT max(scored_at) FROM sentiment_scores),
              (SELECT max(hour) FROM hourly_sentiment)
            """
        )
    ).one()
    newest = None
    for dt in rows:
        if dt is None:
            continue
        if dt.tzinfo is None:
            return Issue(
                "timezone_consistency",
                "ERROR",
                "a stored timestamp has no timezone (naive) - must be timestamptz",
            )
        newest = dt if newest is None or dt > newest else newest
    if newest is not None and newest > now + timedelta(minutes=5):
        return Issue(
            "timezone_consistency",
            "ERROR",
            f"newest stored row ({_fmt_utc(newest)}) is in the future by "
            f"{(newest - now).total_seconds() / 3600:.1f}h",
        )
    return Issue(
        "timezone_consistency",
        "PASS",
        f"all timestamps timezone-aware; newest stored data {_fmt_utc(newest)}",
    )


def run_quality_checks() -> DataQualityReport:
    session = get_session()
    report = DataQualityReport(generated_at=datetime.now(timezone.utc).isoformat())
    try:
        tz_issue = check_timezone_consistency(session)
        for coin in get_settings().coin_list:
            quality = CoinQuality(coin=coin)
            quality.issues.append(tz_issue)
            quality.issues.extend(check_duplicates(session, coin))
            quality.issues.extend(check_price_candles(session, coin))
            quality.issues.extend(check_sentiment_hours(session, coin))
            quality.issues.extend(check_sentiment_scores(session, coin))
            report.coins.append(quality)
    finally:
        session.close()
    return report


def export_report(report: DataQualityReport) -> Path:
    DATA_QUALITY_DIR.mkdir(parents=True, exist_ok=True)
    date = report.generated_at[:10]
    path = DATA_QUALITY_DIR / f"data_quality_{date}.json"
    payload = {
        "generated_at": report.generated_at,
        "status": report.status,
        "coins": [
            {
                "coin": c.coin,
                "status": c.status,
                "issues": [asdict(i) for i in c.issues],
            }
            for c in report.coins
        ],
    }
    path.write_text(json.dumps(payload, indent=2, default=str), encoding="utf-8")
    return path


def print_report(report: DataQualityReport) -> None:
    print(f"Data quality report generated at {report.generated_at}")
    print(f"Overall: {report.status}")
    print()
    for coin in report.coins:
        print(f"=== {coin.coin} [{coin.status}] ===")
        for issue in coin.issues:
            print(f"  {issue.status:<7} {issue.check:<24} {issue.message}")
        print()


def main() -> None:
    report = run_quality_checks()
    export_report(report)
    print_report(report)


if __name__ == "__main__":
    main()