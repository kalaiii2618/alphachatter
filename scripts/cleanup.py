"""AlphaChatter automatic cleanup.

Production rules:
    - compress logs older than 30 days to .gz (keeping the .gz)
    - delete temporary reports older than 90 days
    - NEVER delete analysis_results rows
    - NEVER delete raw market data (raw_posts / price_candles)

Only files on disk are touched; database tables are never modified.
Reports produced by the analysis pipeline are replaced every run, so
deleting copies older than 90 days is safe - the durable record stays in
the append-only analysis_results table.

Scheduled weekly (AlphaChatter\\Cleanup, Sunday 03:00). Usage:
    python scripts/cleanup.py
"""

import gzip
import shutil
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

# Allow running as a plain script from the scripts/ dir.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.monitoring.checks import LOGS_DIR, PROJECT_ROOT, REPORTS_DIR

LOG_MAX_AGE_DAYS = 30
REPORT_MAX_AGE_DAYS = 90

# Directories that hold temporary exports only. Never includes the database.
REPORT_AGE_CANDIDATE_DIRS = [REPORTS_DIR]


def _older_than(path: Path, days: int, now: datetime) -> bool:
    """File mtime older than `days` (compare aware mtimes)."""
    try:
        mtime = datetime.fromtimestamp(path.stat().st_mtime, tz=timezone.utc)
    except OSError:
        return False
    return mtime < now - timedelta(days=days)


def compress_old_logs(now: datetime, dry_run: bool = False) -> int:
    """Gzip logs older than LOG_MAX_AGE_DAYS. Returns number compressed."""
    compressed = 0
    LOGS_DIR.mkdir(exist_ok=True)
    for log in sorted(LOGS_DIR.glob("*.log")):
        if _older_than(log, LOG_MAX_AGE_DAYS, now):
            gz_path = log.with_suffix(log.suffix + ".gz")
            if gz_path.exists():
                continue  # previously compressed, leave the .gz alone
            if dry_run:
                print(f"  [dry-run] would gzip {log.name}")
            else:
                with open(log, "rb") as src, gzip.open(gz_path, "wb") as dst:
                    shutil.copyfileobj(src, dst)
                log.unlink()
                compressed += 1
                print(f"  compressed {log.name} -> {gz_path.name}")
    return compressed


def delete_old_dq_reports(now: datetime, dry_run: bool = False) -> int:
    """Delete data-quality snapshot reports older than REPORT_MAX_AGE_DAYS."""
    deleted = 0
    dq_dir = REPORTS_DIR / "data_quality"
    if not dq_dir.is_dir():
        return deleted
    for f in sorted(dq_dir.glob("data_quality_*.json")):
        if _older_than(f, REPORT_MAX_AGE_DAYS, now):
            if dry_run:
                print(f"  [dry-run] would delete {f.name}")
            else:
                f.unlink()
                deleted += 1
                print(f"  deleted old data-quality report {f.name}")
    return deleted


def delete_old_analysis_reports(now: datetime, dry_run: bool = False) -> int:
    """Delete temporary analysis reports (reports/*) older than 90 days.

    The durable record lives in analysis_results (never deleted); these per-
    date exports are regenerated on every daily run, so an old copy is safe
    to remove once the freshness window has passed.
    """
    deleted = 0
    for path in sorted(REPORTS_DIR.iterdir()):
        if not path.is_file():
            continue  # skip dirs like data_quality/
        if path.name.endswith((".json", ".csv", ".md", ".gz")):
            if _older_than(path, REPORT_MAX_AGE_DAYS, now):
                if dry_run:
                    print(f"  [dry-run] would delete {path.name}")
                else:
                    path.unlink()
                    deleted += 1
                    print(f"  deleted temporary report {path.name}")
    return deleted


def main() -> None:
    import argparse

    parser = argparse.ArgumentParser(description="AlphaChatter automatic cleanup.")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="list what would be cleaned without changing anything",
    )
    args = parser.parse_args()

    now = datetime.now(timezone.utc)
    print(f"Cleanup at {now.isoformat()}" + (" (DRY RUN)" if args.dry_run else ""))
    print(f"Project: {PROJECT_ROOT}")
    print(f"Logs dir: {LOGS_DIR}")
    print(f"Reports dir: {REPORTS_DIR}")
    print()

    compressed = compress_old_logs(now, dry_run=args.dry_run)
    dq_deleted = delete_old_dq_reports(now, dry_run=args.dry_run)
    reports_deleted = delete_old_analysis_reports(now, dry_run=args.dry_run)

    print()
    print(
        f"compressed={compressed} logs, deleted {dq_deleted} data-quality snapshots, "
        f"deleted {reports_deleted} temporary reports."
    )
    print(
        "Note: analysis_results and raw market data (price_candles/raw_posts) "
        "are never touched."
    )


if __name__ == "__main__":
    main()