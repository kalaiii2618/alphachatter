# AlphaChatter — Backend

Crypto sentiment-price research pipeline: hourly ingestion (Reddit + StockTwits
posts, Binance candles), local FinBERT scoring, hourly aggregation, daily
statistically rigorous analysis (cross-correlation, Granger causality,
walk-forward replication), self-monitoring, and a read-only FastAPI.

> **Master project README** (overview, architecture, dashboard, setup):
> see [`alphachatter-dashboard/README.md`](../alphachatter-dashboard/README.md).

## Quick start

```bash
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt

copy .env.example .env    # Reddit credentials + DATABASE_URL
python -m app.db.init_db

# run the API
venv\Scripts\python.exe -m uvicorn app.api.main:app --host 127.0.0.1 --port 8000
```

Requires Python 3.12 and a local PostgreSQL instance. Free Reddit API
credentials: https://www.reddit.com/prefs/apps (script app). StockTwits and
Binance need no auth for the public endpoints used.

## Manual pipeline runs

| Command | What it does |
|---|---|
| `python scripts/run_ingestion.py` | One ingestion cycle (Reddit + StockTwits + Binance) |
| `python -m app.sentiment.finbert_scorer` | Score unscored posts (FinBERT, local) |
| `python -m app.analysis.aggregate` | Rebuild `hourly_sentiment` (volume-weighted, UTC) |
| `python scripts/run_analysis.py ALL` | Daily research run for every coin (≥ 50 samples) |
| `python scripts/health_check.py` | Run all health checks, store results + metrics |
| `python scripts/data_quality.py` | Per-coin data integrity report |
| `python scripts/check_alerts.py` | Alert engine (deduplicated, append-only) |
| `python scripts/cleanup.py` | Compress old logs, purge old temp reports |

## Scheduled tasks

Registered via the `task_*.xml` files (Windows Task Scheduler, folder
`AlphaChatter\`): HourlyIngestion (`:00`), HourlyScoring (`:15`),
DailyAnalysis (01:00), HealthCheck (`:30`), Cleanup (Sun 03:00).
Registration commands are in the master README and `docs/operations.md`.

## Documentation

- `docs/analysis_pipeline.md` — research pipeline: thresholds, statistics, outputs, API
- `docs/operations.md` — monitoring, health checks, alerts, backup/recovery drills
- `docs/archive/` — archived V1 readiness + validation phase reports

## Structure

```
app/api/main.py         read-only FastAPI endpoints
app/analysis/           correlation (lags, BH, walk-forward), aggregation, summarizer
app/db/                 models, session, init_db, migrations/*.sql
app/ingestion/          reddit / stocktwits / binance scrapers
app/monitoring/         health-check primitives + storage (health, metrics, alerts)
app/sentiment/          FinBERT scorer
scripts/                runnable pipeline stages + PowerShell scheduler wrappers
```

## Environment

All configuration comes from `.env` (see `.env.example`): `REDDIT_CLIENT_ID`,
`REDDIT_CLIENT_SECRET`, `DATABASE_URL`, `TRACKED_COINS`,
`BINANCE_BASE_URL`, `STOCKTWITS_BASE_URL`. Never commit `.env`.
