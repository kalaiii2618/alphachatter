# AlphaChatter V1 — Portfolio Case Study

Date: 2026-08-05 · Status: released (V1.0.0-rc.2) · Author: Kalaiselvan

---

## Background

AlphaChatter is a self-hosted research platform that answers a question many
traders ask but few verify: **does crypto social sentiment lead or lag
price?** It is a full end-to-end product — hourly data collection,
statistically defensible analysis, and a polished, self-monitoring dashboard —
built with one governing constraint: *no fake answers.* Nearly every design
decision (data alignment, multi-test correction, out-of-sample validation,
null-result reporting) exists to keep the system honest about what its data
can and cannot support.

## Problem

- Retail traders rely on gut feel, paid signals, and social-media sentiment
  with no evidence of predictive power.
- Existing crypto sentiment analyses are rarely reproducible: single-lag
  correlations, no multiple-comparison correction across many lags, no
  out-of-sample validation, and results that come from cherry-picked lag
  windows.
- Free-tier sentiment APIs are rate-limited and costly; sending social data
  to third-party scorers makes the system neither fast nor self-contained.

## Research

Methodology was designed before the first line of model code:

- **Hypothesis:** hourly social sentiment carries lead/lag information
  relative to hourly price moves.
- **Test design:** cross-correlate log price returns against
  volume-weighted sentiment over 49 lags (−24 h … +24 h).
- **Multiple comparisons:** Benjamini-Hochberg correction over the full lag
  family, because 49 simultaneous tests at α = 0.05 produce ~2.5 guaranteed
  false positives per run if left uncorrected.
- **Causality:** Granger f-test between the sentiment and price series.
- **Out-of-sample:** 70/30 train/hold-out walk-forward split; only lags that
  replicate in the held-out window are reported as signals.
- **Data floor:** ≥ 50 aligned hourly samples required before any claim;
  below that, the report is explicitly `insufficient_data`.

## Architecture

Two processes, one machine. A Python/FastAPI backend owns all data and
computation; a Next.js frontend is a pure read-only consumer.

- **Backend** (`alphachatter/`): FastAPI + SQLAlchemy; layers for ingestion
  (`reddit_scraper`, `stocktwits_scraper`, `binance_price`), sentiment
  (`finbert_scorer`), aggregation, analysis (`aggregate.py`,
  `correlation.py`, `summarizer.py`), and monitoring (`checks.py`,
  `store.py`).
- **Data:** PostgreSQL, 8 tables including append-only `analysis_results`,
  `system_health`, `pipeline_metrics`, `system_alerts`.
- **Frontend** (`alphachatter-dashboard/`): Next.js 15 App Router, 9 pages,
  TanStack Query, Recharts overlays, dark-first Base UI components.
- **Ops:** Windows Task Scheduler (5 XML-defined tasks), PowerShell wrappers,
  pg_dump backups, per-day logs, weekly cleanup.

## Implementation

- Built in phases: schema → ingestion → FinBERT scoring → hourly aggregation
  → analysis engine → monitoring → dashboard → hardening.
- Price data from Binance 1-hour klines; Reddit via PRAW; StockTwits via
  public stream endpoints. Data edge cases are handled deliberately:
  deduplication via DB constraints, UTC-hour alignment on
  `Math.floor(ts / 3_600_000)` keys, sparse social volume, and sparse nights
  when only price candles exist.
- Daily analysis runs append a new `analysis_results` row per coin only when
  the 50-sample floor is met; every dashboard number comes from those stored
  rows, never recomputed on request.

## Challenges

1. **Many-lag testing trap.** 49 lags × daily runs guarantees false
   discoveries; naive reporting would mint signals that do not exist.
2. **UTC/hour alignment.** StockTwits timestamps arrive with mixed timezone
   offsets; sentiment must be bucketed to UTC hours and joined to Binance
   `open_time` on the exact hour key — otherwise every result shifts by an
   hour.
3. **Cold start.** No signal is possible before ~50 aligned hours (≈ 2+ days
   off), so the entire system must treat "not enough data" as a valid state
   at every layer.
4. **Idempotency under retries.** Hourly runs must never double-count; the
   dedup has to live in the database, not in application code.
5. **CPU-only FinBERT.** Scoring must stay cheap (~122 ms/post, model loaded
   once per run at ~1.9 s) to fit a single low-cost machine.
6. **One-box budget.** API bound to loopback; every subsystem shares one
   PostgreSQL instance; file growth is bounded by the weekly cleanup task.

## Solutions

1. **Benjamini–Hochberg correction on the full 49-lag family**, followed by a
   70/30 walk-forward split as the final gate. Only replicating lags are
   reported; the rest appear as an explicit null result.
2. **A UTC hour key** in the aggregation step, with the alignment rule
   documented in both the code and architecture docs; sentiment history is
   UTC-aligned by construction.
3. **`insufficient_data` as a first-class state** everywhere: 50-sample
   guard in the analysis, freshness thresholds in monitoring, and a
   "/50 samples" progress state in the dashboard instead of an error.
4. **Unique constraints** on `(source, source_post_id)` (posts) and
   `(coin, open_time)` (candles) — idempotent ingestion is guaranteed at the
   storage layer.
5. **One FinBERT run per hour:** single pipeline load, batched inference,
   only unreviewed posts scored.
6. **Fixed deployment grid:** loopback API + one public dashboard port + 5
   scheduler tasks + daily dumps; the restore drill is verified end-to-end.

## Performance

| Metric | Result |
|---|---|
| DB queries | 0.7–2.5 ms avg (max 9.9 ms) |
| FinBERT inference | 122 ms avg/post; 1.9 s model load per run |
| Hourly pipeline cycle | ~12 s |
| API responses | 7–23 ms avg; p95 ≤ 40 ms |
| Memory | API ~167 MB RSS; scorer ~687 MB RSS |
| Dashboard build | First Load JS 243–404 KB/route; 12/12 routes |

## Outcome

- **V1.0-rc.2 released:** production build clean (TypeScript, ESLint 0/0),
  12/12 Next.js routes, full route smoke test passed.
- **Pipeline live and scheduled** on a single Windows box: 5 scheduled
  tasks, per-day logs, weekly cleanup, verified backups.
- **Honest defaults as release state:** analysis results correctly start
  empty until ≥ 50 aligned hours per coin accumulate — the system refuses to
  invent signals.
- **Self-observing:** health checks, growth metrics, deduplicated alerts,
  and per-coin data-quality reports all served read-only by the API.
- **Recoverable:** pg_dump → pg_restore drill reproduced identical row counts
  across all tables.

## Lessons Learned

1. Statistical rigor is a product feature, not decoration.
2. Build the "not enough data" state first — retrofitting it costs.
3. Database-level uniqueness beats code-level dedup.
4. A read-only API is a fast, safe API.
5. Store observability next to the data you observe — it removes an entire
  class of ops integration work.
6. Append-only tables make both auditing and dashboards trivial.