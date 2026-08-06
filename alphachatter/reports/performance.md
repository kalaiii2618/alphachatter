# AlphaChatter V1 Performance Report

Date: 2026-08-05
Environment: Windows 10/11, PostgreSQL 18.4 (local), SQLAlchemy 2.0.35, FastAPI 0.115.0 (uvicorn), FinBERT ProsusAI/finbert (local, CPU), Python 3.12 venv.
Dataset volume at test time: raw_posts 228, price_candles 265, sentiment_scores 228, hourly_sentiment 52, analysis_results 0.
Method: real execution of the production pipeline + live HTTP requests against a uvicorn server; each number below is measured, not estimated. Raw data: `reports/performance_raw.json`.

## Summary

| Area | Result | Verdict |
|---|---|---|
| Database queries | 0.7–2.5 ms avg (worst 9.9 ms) | Excellent |
| FinBERT inference | 122 ms avg per text, 1.9 s model load | Fast for hourly batch |
| Pipeline stages | 1.2–4.3 s per stage | Far under 1 h cadence |
| API response times | 7–23 ms avg, p95 ≤ 40 ms | Excellent |
| API server memory | ~167 MB RSS (idle) | Acceptable |
| FinBERT process memory | ~687 MB RSS | Acceptable on dev machine |

## 1. Database Query Latency (5 runs each)

| Query | avg (ms) | min (ms) | max (ms) |
|---|---|---|---|
| COUNT raw_posts | 0.86 | 0.22 | 3.33 |
| latest prices (per coin) | 1.24 | 0.63 | 3.45 |
| latest sentiment (per coin) | 0.73 | 0.34 | 2.14 |
| price/sentiment overlay join | 0.67 | 0.53 | 1.11 |
| analysis history | 0.70 | 0.26 | 2.39 |
| health check latest state | 0.88 | 0.25 | 3.21 |

All queries comfortably sub-10 ms at current volume. Queries are index-backed; no optimization needed until volume grows by orders of magnitude.

## 2. FinBERT Runtime (real inference, fresh process)

| Metric | Value |
|---|---|
| Model load time | 1.91 s (once per scoring run) |
| Avg inference | 121.5 ms per text (CPU) |
| Min / max inference | 73.6 / 819.6 ms |
| Process RSS | ~687 MB |
| Inference count measured | 20 texts |

With hourly cadence and ~1–10 posts/hour, scoring cost is negligible: model load dominates, and it happens once per run. 228 texts (current backlog) would take ~28 s wall-clock worst case, far below the hourly window.

## 3. Pipeline Stage Runtimes (real runs)

| Stage | Runtime (s) |
|---|---|
| ingestion (run_ingestion.py) | 4.10 |
| scoring (finbert_scorer) | 1.25 |
| aggregation (aggregate module) | 1.36 |
| analysis (run_analysis.py ALL) | 2.70 |
| health_check.py | 3.53 |
| data_quality.py | 1.44 |
| check_alerts.py | 3.79 |
| cleanup.py | 1.37 |

Total pipeline: ~12 s for the whole hourly cycle; schedulers run each stage in separate windows (top of hour / :15 / :30, analysis 01:00). No cadence risk.

## 4. API Response Times (25 sequential requests per endpoint)

| Endpoint | avg (ms) | p95 (ms) | max (ms) |
|---|---|---|---|
| GET /coins | 11.3 | 25.8 | 87.1 |
| GET /coins/BTC/overlay | 22.9 | 39.3 | 155.4 |
| GET /analysis/latest | 9.9 | 32.1 | 38.3 |
| GET /system/health | 20.0 | 39.6 | 39.8 |
| GET /system/metrics | 15.8 | 33.6 | 38.8 |
| GET /system/data-quality | 7.2 | 24.5 | 28.1 |

Max values include first-request cold start (imports, connection pool). Steady state is sub-40 ms at p95. The heaviest endpoint (overlay) stays under 40 ms at p95 with the current dataset.

## 5. Server Resources

| Process | RSS |
|---|---|
| uvicorn API server (idle, after warmup) | ~167 MB |
| FinBERT scoring process (torch + model) | ~687 MB |
| API server CPU (idle between requests) | 0% |

Both processes coexist fine on the dev machine (8 GB+ RAM). The scoring process exits after each run, so peak combined footprint is transient.

## Bottlenecks and Notes

- First inference after model load includes warmup (~700–820 ms); steady-state per-text is 75–150 ms.
- API max latencies are one-time warmup effects (imports, DB pool creation), not steady-state.
- All measurements were taken against the live PostgreSQL instance with the scheduler tasks disabled, so numbers reflect isolated runs.
- No code changes were required to achieve these numbers; current index strategy (unique per coin/hour, timestamps) is sufficient at this scale.

## Repeatability

Re-run anytime with:
```
venv\Scripts\python.exe C:\Users\Kalai\AppData\Local\Temp\opencode\benchmark.py
```
Results are appended to `reports/performance_raw.json`.
