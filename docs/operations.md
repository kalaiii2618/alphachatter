# AlphaChatter Operations Guide

Operations, monitoring and recovery for the AlphaChatter V1 backend. This
layer makes the pipeline **self-monitoring**: every run stores its results
in the database, and the read-only API serves them. No external monitoring
services are used; everything runs locally on the machine where the
scheduled tasks run.

---

## System Architecture

```
                       ┌──────────────────────────────────────────────────────┐
                       │  Postgres (app/db/models.py)                        │
   hourly ingestion ──▶│  raw_posts / price_candles                          │
   (HourlyIngestion)   │  sentiment_scores / hourly_sentiment                │
   hourly scoring ────▶│  analysis_results  (append-only research history)   │
   (HourlyScoring)     │                                                    │
   daily analysis ────▶│  system_health      (append-only check results)     │
   (DailyAnalysis)     │  pipeline_metrics   (growth snapshots)              │
   hourly health ─────▶│  system_alerts      (append-only alerts)            │
   (HealthCheck)       └──────────────────────────────────────────────────────┘
                                     ▲                    │
   scripts/*.py                      │ writes             │ reads (read-only)
   scripts/*.ps1 (scheduler) ────────┘                    ▼
                                  app/api/main.py (FastAPI)
                                  GET /system/health · /metrics · /alerts
                                  GET /system/data-quality
```

Layers:

| Layer | Module | Responsibility |
|---|---|---|
| Checks | `app/monitoring/checks.py` | shared PASS/WARNING/ERROR check primitives |
| Storage | `app/monitoring/store.py` | append health rows, metrics, alerts (deduped) |
| Health | `scripts/health_check.py` | run all checks, store, print, exit code |
| Quality | `scripts/data_quality.py` | per-coin data integrity report |
| Alerts | `scripts/check_alerts.py` | threshold engine, writes `system_alerts` |
| Cleanup | `scripts/cleanup.py` | log compression + temp report retention |
| Serving | `app/api/main.py` | read-only `/system/*` endpoints |
| Schema | `app/db/migrations/002_create_monitoring_tables.sql` | monitoring tables |

## Scheduler Timing

All tasks live under the `AlphaChatter\` folder in Windows Task Scheduler
(registered from the `task_*.xml` files in the project root).

| Task | Trigger | Runs |
|---|---|---|
| `AlphaChatter\HourlyIngestion` | every hour `:00` | `scripts/ingest_hourly.ps1` → `run_ingestion.py` |
| `AlphaChatter\HourlyScoring` | every hour `:15` | `scripts/score_hourly.ps1` → `finbert_scorer.py` + `aggregate.py` |
| `AlphaChatter\DailyAnalysis` | daily `01:00` | `scripts/analyze_daily.ps1` → `run_analysis.py ALL` |
| `AlphaChatter\HealthCheck` | every hour `:30` | `scripts/health_hourly.ps1` → `health_check.py` + `data_quality.py` + `check_alerts.py` |
| `AlphaChatter\Cleanup` | weekly Sun `03:00` | `scripts/cleanup_weekly.ps1` → `cleanup.py` |

Registration (idempotent; XML files are UTF-16 Task Scheduler exports):

```
schtasks /Create /TN "AlphaChatter\HourlyIngestion" /XML task_hourly_ingestion.xml /F
schtasks /Create /TN "AlphaChatter\HourlyScoring"   /XML task_hourly_scoring.xml   /F
schtasks /Create /TN "AlphaChatter\DailyAnalysis"   /XML task_daily_analysis.xml   /F
schtasks /Create /TN "AlphaChatter\HealthCheck"     /XML task_health_check.xml     /F
schtasks /Create /TN "AlphaChatter\Cleanup"         /XML task_cleanup.xml          /F
```

Timing rationale: ingestion writes at `:00`, scoring + aggregation finish
around `:30`, so the health check at `:30` observes a complete cycle. A
health check is therefore expected to PASS with data up to ~1.5h old; the
alert engine is stricter (2h) and is the "something is wrong" signal.

Logs are appended to `logs/{stage}_YYYY-MM-DD.log` (one file per day),
plain UTF-8, using the same wrapper style for every stage:
`===== run 2026-08-05 20:30:00 =====` header followed by script output.

## Health Checks

`scripts/health_check.py` (runs hourly at `:30`):

| Component | What it verifies | PASS | WARNING | ERROR |
|---|---|---|---|---|
| Database | `SELECT 1` via SQLAlchemy | ok | — | unreachable / error |
| Binance | `GET /api/v3/time` | HTTP < 500 | — | network/HTTP error |
| StockTwits | `GET /streams/symbol/BTC.X.json` (browser UA, same as scraper) | HTTP < 500 | — | network/HTTP error |
| Reddit | `GET /api/v1/scopes` | HTTP < 500 | — | network/HTTP error |
| Scheduler | all 5 `AlphaChatter\*` tasks registered and Ready | all ok | — | missing/failed task |
| Ingestion | newest `raw_posts.fetched_at` / `price_candles.open_time` | ≤ 3h | ≤ 6h | > 6h |
| Sentiment | newest `sentiment_scores.scored_at` | ≤ 3h | ≤ 6h | > 6h |
| Aggregation | newest `hourly_sentiment.hour` | ≤ 3h | ≤ 6h | > 6h |
| Analysis | newest `analysis_results.generated_at` | ≤ 36h | ≤ 72h | > 72h |
| Disk | free space on the project drive | < 80% | < 90% | ≥ 90% |
| LogDir | `logs/` exists and is writable | ok | — | missing/unwritable |
| ReportDir | `reports/` exists and is writable | ok | — | missing/unwritable |

Every result row is appended to `system_health` (never overwritten) and a
`pipeline_metrics` snapshot is recorded. Exit code is 1 when any component
is ERROR (so the scheduled task's "fail" action can be used).

The `Scheduler` check reads task state with
`schtasks /query /tn AlphaChatter\<name> /fo LIST /v`; a task registered
but never run yet (last_result=267011) counts as ok, a task with a failed
last run is ERROR.

## Data Quality

`scripts/data_quality.py` (hourly with the health check) checks every
tracked coin and writes a `DataQualityReport`:

| Check | Meaning | Severity on failure |
|---|---|---|
| duplicate_price_rows | duplicate `(coin, open_time)` candle rows | ERROR |
| duplicate_sentiment_rows | any post scored more than once | ERROR |
| missing_hourly_candles | price span vs. distinct hourly slots | WARNING |
| price_gaps | consecutive candles > 1h apart | WARNING |
| missing_sentiment_hours | price hours without an `hourly_sentiment` row | WARNING |
| null_scores | NULL score/label in `sentiment_scores` | WARNING |
| outlier_values | score outside the signed `[-1, +1]` range | ERROR |
| timezone_alignment | candles not on UTC hour boundaries | ERROR |
| timezone_consistency | naive timestamps or rows newer than `now()` | ERROR |
| future_timestamps | candle rows in the future (clock skew) | ERROR |

Reports are exported append-only to `reports/data_quality/data_quality_YYYY-MM-DD.json`
(the latest file is served by `GET /system/data-quality`). Low sentiment
coverage is a WARNING at these data volumes — social posts are sparse and
many hours simply have no mentions.

## Alerts

`scripts/check_alerts.py` (hourly with the health check) triggers an alert
when a condition fires, and appends it to `system_alerts`. A condition that
persists across runs is **not** re-alerted (dedupe on open alerts), so the
table shows one row per distinct incident.

| Alert type | Condition | Severity |
|---|---|---|
| `stale_ingestion` | no ingestion for > 2h | critical |
| `stale_scoring` | no scoring for > 2h | critical |
| `stale_aggregation` | no aggregation for > 2h | critical |
| `stale_analysis` | no analysis for > 2 days (or never) | warning |
| `database_unreachable` | `SELECT 1` fails | critical |
| `binance_unavailable` | Binance HTTP probe fails | critical |
| `stocktwits_unavailable` | StockTwits HTTP probe fails | warning |
| `disk_usage_high` | disk usage ≥ 90% | critical |

No notification integrations yet — alerts are stored and visible via
`GET /system/alerts`. Alert meaning:

- **critical** = data pipeline is not producing data (or about to fail);
  investigate within the hour.
- **warning** = degradation or missing research output; investigate within
  a day.

### Alert meanings in practice

- `stale_ingestion/scoring/aggregation` — the hourly cycle broke. First
  check Task Scheduler: `schtasks /query /tn AlphaChatter\HourlyIngestion`.
  Then check `logs/ingestion_*.log` for exceptions. Reddit/StockTwits rate
  limits and Binance outages surface here.
- `stale_analysis` — no research run for 2+ days. Check `DailyAnalysis`
  task and `logs/analysis_*.log`. Expected in the first days of operation
  until 50 aligned hourly samples exist.
- `database_unreachable` — check the Postgres service (e.g. `sc query
  postgresql-x64-18`), then `.env` `DATABASE_URL`.
- `disk_usage_high` — clean up or move the `venv/` / PostgreSQL data
  directory; the hourly Cleanup task only touches logs and reports.
- `binance/stocktwits_unavailable` — external API down or IP-blocked
  (StockTwits sits behind Cloudflare; the browser UA used by both the
  scraper and the health check is required).

## Recovery Procedures

1. **Pipeline stalled (ingestion/scoring alerts).** Run the failing stage
   manually:
   ```
   powershell -File scripts\ingest_hourly.ps1
   powershell -File scripts\score_hourly.ps1
   ```
   Watch `logs/{stage}_YYYY-MM-DD.log`. Most stalls are transient API
   errors; the next hourly cycle self-heals.
2. **Clock skew / future timestamps (data quality ERROR).** Check the
   system clock is synced (`w32tm /resync`). Future-dated rows must be
   corrected in the DB (see Database Maintenance) before health checks
   return PASS.
3. **Analysis missing.** Run `python scripts/run_analysis.py ALL` manually.
   If a coin reports `insufficient_data`, it needs ≥ 50 aligned hours —
   that is expected behavior, not a fault.
4. **Alerts already open.** Open alerts are intentionally not re-triggered.
   After recovery, mark them resolved so new incidents alert again:
   ```
   UPDATE system_alerts SET is_open = FALSE WHERE is_open = TRUE;
   ```
5. **API down.** Restart: `venv\Scripts\python.exe -m uvicorn app.api.main:app --host 127.0.0.1 --port 8000`

## Database Maintenance

Monitoring tables (created by `python -m app.db.init_db`, canonical SQL in
`app/db/migrations/002_create_monitoring_tables.sql`):

```
system_health      id, checked_at, component, status, message, duration_ms
pipeline_metrics   id, recorded_at, raw_posts, price_candles, sentiment_scores,
                   hourly_sentiment, analysis_results, rows_added, runtime_ms
system_alerts      id, created_at, alert_type, severity, message, is_open
```

- All three are **append-only** by design; the API never updates them.
- `system_health` grows by 12 rows/hour (~9k rows/month) — negligible, but
  the oldest month can be archived if ever needed:
  `DELETE FROM system_health WHERE checked_at < now() - interval '6 months';`
- `system_alerts` should be resolved (see Recovery) rather than deleted so
  incident history is preserved.
- **Never delete** `analysis_results` (durable research history) or
  `raw_posts`/`price_candles` (raw market data). The only automated
  deletions are the temp file exports handled by `scripts/cleanup.py`.

## Backup Strategy

- **Database:** the durable record. Use `pg_dump` daily:
  ```
  "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" -U postgres -Fc crypto_sentiment -f backups\crypto_YYYY-MM-DD.dump
  ```
  Keep 30 days of dumps. `analysis_results`, `raw_posts`, `price_candles`
  are the tables that matter most; monitoring tables can be excluded from
  nightly dumps and archived monthly.
- **Files:** `reports/` and `logs/` are regenerated/compressed by Cleanup;
  no backup needed. `.env` holds credentials — keep one copy outside the
  repo. Code lives in the project folder; keep a zip or VCS snapshot of
  `app/` + `scripts/` + the `task_*.xml` files.
- **Restore:** `pg_restore -U postgres -d crypto_sentiment backups\crypto_YYYY-MM-DD.dump`

## Monitoring

- Health: `GET /system/health` — latest result per component + history
  (default 100 rows, `?limit=` to change). `latest_run` is the newest
  `checked_at`; empty `latest_run` means HealthCheck has never run.
- Growth: `GET /system/metrics` — latest snapshot + `delta_vs_previous` so
  row growth between runs is visible at a glance.
- Alerts: `GET /system/alerts` — open alerts first, then history.
- Quality: `GET /system/data-quality` — latest stored report file.
- All four endpoints are **read-only**: they never execute checks or touch
  anything but stored results.

Quick health triage from the shell:

```
curl http://localhost:8000/system/health | findstr status
```

Expected steady state: `Database/Binance/StockTwits/Reddit/Scheduler/
Ingestion/Sentiment/Aggregation/Disk/LogDir/ReportDir` all PASS once the
pipeline has been running for a full hourly cycle; `Analysis` stays ERROR
until the first successful daily analysis run (needs ≥ 50 aligned hours
per coin); a future-dated aggregation bucket is a clock-skew data fault
and must be fixed before the check goes green.

### Backup / Restore Drill (verified 2026-08-05)

The procedure in "Backup Strategy" was executed end-to-end against the live
database and passed:

1. Dump: `pg_dump -U postgres -Fc crypto_sentiment -f backups\crypto_YYYY-MM-DD.dump`
2. Restore: created scratch DB `crypto_restore_test`, `pg_restore --no-owner`
3. Verified: all 7 tables had identical row counts in production and restored
   DB (raw_posts 228, price_candles 270, sentiment_scores 228,
   hourly_sentiment 52, analysis_results 0, system_health 96,
   system_alerts 2); sampled hourly_sentiment join returned expected rows.
   Scratch DB dropped afterwards.
4. File backup: `reports/` and `logs/` archived to
   `backups\files_YYYY-MM-DD.zip` (preserving subfolders), restored to a
   scratch dir, 22 files (logs 4, reports 18) verified present.

Note: `pg_dump`/`pg_restore` live at `D:\postgresql\bin\` on this machine,
not the default `C:\Program Files\PostgreSQL\18\bin`. If you reinstall or
move PostgreSQL, update the command path in "Backup Strategy" accordingly.
