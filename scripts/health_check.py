"""AlphaChatter health monitor.

Runs every component check, prints a PASS/WARNING/ERROR line for each,
appends every result to the system_health table (append-only), and records
a pipeline_metrics snapshot so growth can be tracked.

Components checked:
    Database, Binance, StockTwits, Reddit, Scheduler,
    Ingestion, Sentiment, Aggregation, Analysis (freshness),
    Disk, LogDir, ReportDir

Usage:
    python scripts/health_check.py

Exit code 0 when no component is in ERROR, 1 otherwise (so the scheduled
task can be configured to alert on failure).
"""

import sys
from datetime import datetime, timezone
from pathlib import Path
import time

# Allow running as a plain script from the scripts/ dir.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.monitoring.checks import run_all_checks
from app.monitoring.store import record_pipeline_metrics, store_health_rows


def main() -> int:
    started = time.perf_counter()
    checked_at = datetime.now(timezone.utc)
    print(f"Health check at {checked_at.isoformat()}")

    results = run_all_checks()

    stored = store_health_rows(results, checked_at=checked_at)
    print(f"Stored {stored} results in system_health.")

    metric = record_pipeline_metrics((time.perf_counter() - started) * 1000)
    print(
        f"Pipeline metrics stored (id={metric.id}, rows_added={metric.rows_added}, "
        f"runtime_ms={metric.runtime_ms})."
    )

    print()
    print(f"{'component':<15}{'status':<10}message")
    print("-" * 88)
    any_error = False
    for r in results:
        any_error = any_error or r.status == "ERROR"
        print(f"{r.component:<15}{r.status:<10}{r.message}")
        if r.status != "PASS":
            print(f"{'':<15}{'':<10}  duration_ms={r.duration_ms:.1f}")

    # Severity tiers - only ERROR fails the job:
    #   ERROR   - actionable: DB unreachable, external API broken,
    #             disk probe failing, scheduler broken on Windows
    #   WARNING - degraded or expected-transient state (e.g. "never ran"
    #             on a fresh deployment); reported but not a hard failure
    #   PASS    - healthy
    summary = ", ".join(f"{r.component}={r.status}" for r in results)
    print()
    print(f"SUMMARY: {summary}")
    return 1 if any_error else 0


if __name__ == "__main__":
    sys.exit(main())
