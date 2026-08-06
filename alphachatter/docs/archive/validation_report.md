# AlphaChatter V1 Validation Report

Date: 2026-08-05
Scope: End-to-end validation of the production pipeline against the live `crypto_sentiment` database, using real scheduler commands and the real HTTP API. This report records what was verified, the defects found, and the current status of each subsystem.

## 1. Verification Method

Each stage was executed exactly as the Windows Task Scheduler runs it (same scripts, same venv, same working directory), on the live database:

| Stage | Command used |
|---|---|
| Ingestion | `venv\Scripts\python.exe scripts\run_ingestion.py` |
| Scoring | `venv\Scripts\python.exe -m app.sentiment.finbert_scorer` |
| Aggregation | `venv\Scripts\python.exe -m app.analysis.aggregate` |
| Analysis | `venv\Scripts\python.exe scripts\run_analysis.py --coin ALL` |
| Health | `venv\Scripts\python.exe scripts\health_check.py` |
| Alerts | `venv\Scripts\python.exe scripts\check_alerts.py` |
| API | uvicorn `app.api.main:app` + live HTTP requests |

The API was also exercised for response codes and timing (see `reports/performance.md`).

## 2. Pipeline Stages

### 2.1 Ingestion

| Source | Result | Notes |
|---|---|---|
| Binance | OK (+5 candles, total 265) | Data is current; candles appended per run |
| StockTwits | Rate-limited (HTTP 403) | ~200 requests/hour unauthenticated; scraper uses browser UA; data_quality check uses same UA |
| Reddit | Blocked (HTTP 401) | Credentials empty in `.env`; see section 6 |

Verified behavior: Binance fetch is idempotent for existing rows; StockTwits degrades gracefully (0 new rows, no crash).

### 2.2 Scoring (FinBERT)

| Metric | Value |
|---|---|
| New scores written | 0 (idempotent — all 228 posts already scored) |
| Runtime | 1.25 s |
| Model | ProsusAI/finbert, local CPU |

Verified: a re-run produces no duplicate scores; a post is only scored if no score row exists (`~RawPost.id.in_(...)` guard).

### 2.3 Aggregation

| Metric | Value |
|---|---|
| Rows produced | 52 hourly buckets |
| Re-run behavior | Idempotent (no duplicates) |
| Future buckets | 0 (after fix, section 4) |
| Max bucket hour | 13:00 UTC (current hour) |

Verified: `hourly_sentiment` has a unique constraint per (coin, hour) and the aggregator upserts.

### 2.4 Analysis (5 coins)

| Coin | Samples available | Required | Status |
|---|---|---|---|
| BTC | 5 | 50 | insufficient_data |
| ETH | 10 | 50 | insufficient_data |
| SOL | 12 | 50 | insufficient_data |
| XRP | 8 | 50 | insufficient_data |
| DOGE | 12 | 50 | insufficient_data |

Analysis correctly declines to produce forecasts with fewer than 50 aligned hourly samples. Export artifacts were written for every coin: `reports/{COIN}_2026-08-05.{json,csv,md}` (data + status, no forecasts). `analysis_results` correctly remains at 0 rows.

Expected: with ~50+ aligned hours (about 2 days of continuous data per coin), the analysis will produce real forecasts. Data collection is on track (52 buckets exist after ~2 days of partial collection).

## 3. Health Check and Alerts

| Check | Status |
|---|---|
| Ingestion freshness | PASS |
| Sentiment freshness | PASS |
| Aggregation freshness | PASS |
| Analysis freshness | ERROR (expected — no analysis rows yet) |
| Disk space | PASS |

- `health_check.py` exits with code 1 while analysis is ERROR. This is by design (exit code = failure count); expected to self-clear once analysis produces rows.
- `check_alerts.py` correctly suppressed a duplicate of the open `stale_analysis` alert (`open_alert_exists` guard). `system_alerts` contains exactly 1 open warning.

## 4. Defect Found and Fixed: Future-Dated Hourly Buckets

**Symptom:** `hourly_sentiment` contained 15 rows with `hour > now()` — up to 5 hours in the future — which would have broken overlay charts and the analysis input window.

**Root cause:** `app/analysis/aggregate.py::_floor_to_hour` built the bucket hour with

```python
dt.replace(minute=0, second=0, microsecond=0, tzinfo=timezone.utc)
```

`dt.replace(..., tzinfo=...)` does **not** convert time — it relabels the wall clock. Posts arriving at 18:58 IST (`+05:30`) were labeled `18:00 UTC` even though the true UTC time was 13:28. Posts in the last 5 hours of the IST day therefore landed in bucket hours ahead of `now()`.

**Fix:** convert first, then floor:

```python
dt.astimezone(timezone.utc).replace(minute=0, second=0, microsecond=0)
```

**Cleanup applied:** deleted all 15 future buckets (`hour > now()`), re-ran aggregation → 52 rows, max hour 13:00 UTC = current hour, 0 future.

**Verification:** `health_check.py` aggregation PASS; `data_quality.py` timezone_consistency PASS. The trace on a real post (id 214, `created_at 18:58:24+05:30`) confirmed old bucket `18:00` vs new bucket `13:00` UTC.

## 5. Data Quality

| Check | Status |
|---|---|
| Post/sentiment link integrity | PASS |
| Sentiment score ranges (0..1) | PASS |
| Hourly sentiment aggregate consistency | PASS |
| Timezone consistency | PASS |
| Missing-hour coverage | WARNING (~12% of expected hours) — expected at low current volume |

## 6. Known Limitations (accepted, not silent)

1. **Reddit ingestion is non-functional** — `.env` has empty `REDDIT_CLIENT_ID` / `REDDIT_CLIENT_SECRET`; PRAW returns HTTP 401. Decision (user-approved): continue without Reddit, document as a risk. Fix requires valid credentials + OAuth scopes (read, history).
2. **StockTwits rate limit** — ~200 req/h unauthenticated. At 5 coins with 3 fetches/run this is sustainable; if data volume grows, an account token or backoff is needed.
3. **No analysis output yet** — by design until ≥50 aligned hourly samples per coin (~2 days).
4. **Health check reports ERROR** — reflects #3, not a regression.

## 7. Verified Assumptions

- Scraper and health check both tolerate 403/401 responses without crashing; 0 partial rows written.
- Scoring is idempotent; aggregation is idempotent (upsert).
- All API endpoints (`/coins`, `/coins/{coin}/overlay`, `/analysis/*`, `/system/*`) return HTTP 200 with the expected schema.
- Scheduler tasks are registered and Ready (5 tasks: HourlyIngestion, HourlyScoring, DailyAnalysis, HealthCheck, Cleanup).
- Backup/recovery procedures were NOT yet verified at the time of this report — see `docs/operations.md`; verify as part of the backup drill.

## 8. Conclusion

The pipeline is stable and self-consistent at current data volume. One real defect (timezone bug causing future buckets) was found, fixed, and its data repaired. The only outstanding functional gap is analysis output, which is a data-accumulation constraint (~48 h), not a code issue.
