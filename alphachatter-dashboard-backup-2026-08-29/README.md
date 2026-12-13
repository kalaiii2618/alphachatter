# AlphaChatter

**Crypto sentiment-price research pipeline — with statistical honesty built in.**

AlphaChatter continuously ingests social media posts (Reddit, StockTwits) and
hourly market prices (Binance) for five major cryptocurrencies, scores every
post with a local FinBERT model, and tests — with real statistical rigor —
whether social sentiment **leads, lags, or has no relationship with** price
movement. Every result is stored append-only, served through a read-only API,
and visualized in a dark-first Next.js dashboard.

The project is designed to report whatever the data shows — including a
legitimate null result. No LLM APIs, no paid feeds, no inflated claims.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        ALPHACHATTER — SYSTEM OVERVIEW                       │
└─────────────────────────────────────────────────────────────────────────────┘
```

[Architecture documentation →](docs/architecture.md)

## Architecture

```mermaid
flowchart LR
    subgraph Sources
        R[Reddit API<br/>PRAW scraper]
        S[StockTwits API<br/>public endpoint]
        B[Binance API<br/>public OHLCV]
    end

    subgraph Backend["AlphaChatter Backend (FastAPI + Python 3.12)"]
        ING[Ingestion<br/>scripts/run_ingestion.py]
        SCORE[FinBERT Scoring<br/>app/sentiment/finbert_scorer.py]
        AGG[Aggregation<br/>app/analysis/aggregate.py]
        ANL[Analysis<br/>scripts/run_analysis.py]
        MON[Monitoring<br/>health / quality / alerts]
        API[Read-only API<br/>app/api/main.py]
    end

    subgraph Storage["PostgreSQL — crypto_sentiment"]
        RP[(raw_posts)]
        PC[(price_candles)]
        SS[(sentiment_scores)]
        HS[(hourly_sentiment)]
        AR[(analysis_results<br/>append-only)]
        SM[(system_health · pipeline_metrics · system_alerts)]
    end

    R --> ING
    S --> ING
    B --> ING
    ING --> RP
    ING --> PC
    RP --> SCORE --> SS
    SS --> AGG --> HS
    HS --> ANL
    PC --> ANL
    ANL --> AR
    ANL -->|JSON / CSV / MD| REP[(reports/)]
    MON --> SM
    RP & PC & HS & AR & SM --> API

    subgraph Frontend["AlphaChatter Dashboard (Next.js 15)"]
        WEB[Dashboard UI<br/>sentiment · price · reports · system]
    end

    API -->|read-only JSON| WEB
```

The pipeline runs on a schedule (ingestion hourly, scoring hourly +15 min,
analysis daily 01:00, health checks hourly, cleanup weekly) via Windows Task
Scheduler. See [docs/architecture.md](docs/architecture.md) for the deep dive.

## Technology Stack

### Backend (`alphachatter/`)
| Layer | Technology |
|---|---|
| API | FastAPI 0.115 · Uvicorn 0.30 |
| Database | PostgreSQL (SQLAlchemy 2.0 ORM, psycopg2) |
| Sentiment | Transformers 4.44 · PyTorch 2.4 · FinBERT (`ProsusAI/finbert`, local CPU) |
| Analysis | pandas · NumPy · SciPy · statsmodels (Granger causality, BH correction) |
| Ingestion | PRAW (Reddit) · Requests (StockTwits, Binance) |
| Scheduling | Windows Task Scheduler (XML tasks) + PowerShell wrappers |
| Config | Pydantic Settings · python-dotenv |

### Frontend (`alphachatter-dashboard/`)
| Layer | Technology |
|---|---|
| Framework | Next.js 15.5 (App Router, Turbopack) · React 19 · TypeScript 5 |
| Styling | Tailwind CSS v4 · shadcn/ui (Base UI v4 primitives) |
| Data | TanStack Query 5 (15 s stale time, no window-focus refetch) |
| Charts | Recharts 3 (dual-axis sentiment/price overlay, growth charts) |
| Misc | next-themes · lucide-react · clsx + tailwind-merge |

## Project Structure

```
AlphaChatter/
├── alphachatter/                     # Backend (FastAPI)
│   ├── app/
│   │   ├── api/main.py               # Read-only FastAPI endpoints
│   │   ├── analysis/                 # correlation, aggregation, summarizer
│   │   ├── db/                       # models, session, init_db, migrations/
│   │   ├── ingestion/                # reddit, stocktwits, binance scrapers
│   │   ├── monitoring/               # health checks, store (health/metrics/alerts)
│   │   └── sentiment/                # FinBERT scorer
│   ├── scripts/                      # run_ingestion, run_analysis, health_check,
│   │                                 # data_quality, check_alerts, cleanup + .ps1 wrappers
│   ├── docs/                         # analysis_pipeline, operations, architecture
│   ├── task_*.xml                    # Windows Task Scheduler definitions
│   ├── requirements.txt
│   └── .env.example
│
└── alphachatter-dashboard/           # Frontend (Next.js)
    ├── app/                          # routes: overview, coin/[symbol], analysis,
    │                                 # reports, settings, system/{health,metrics,alerts,data-quality}
    ├── components/                   # dashboard UI + shadcn/ui primitives
    ├── lib/                          # types, api client, react-query hooks, utils
    ├── docs/                         # architecture, deployment, portfolio
    ├── screenshots/                  # production-build page captures
    ├── README.md
    └── .env.local.example
```

## Features

- **Multi-source ingestion** — Reddit (PRAW) + StockTwits posts, Binance hourly
  OHLCV candles for BTC, ETH, SOL, XRP, DOGE; deduplicated by source post id.
- **FinBERT sentiment scoring** — every post scored locally (bullish/bearish/
  neutral, −1…+1) with zero per-call API cost.
- **Hourly volume-weighted aggregation** — per-coin hourly sentiment with post
  count and bullish ratio, correctly bucketed in UTC.
- **Statistically rigorous research** — cross-correlation across lags −24h…+24h,
  Benjamini-Hochberg multiple-comparison correction, Granger causality, and
  walk-forward out-of-sample replication. Null results are reported honestly.
- **Append-only research history** — every daily run stored forever; reports
  exported as JSON / CSV / Markdown.
- **Read-only API** — the API never recomputes analysis on request; it only
  serves stored results (keeps the research auditable).
- **Self-monitoring** — hourly health checks (12 components), pipeline growth
  snapshots, per-coin data-quality reports, and a deduplicated alert engine.
- **Dark-first dashboard** — Overview, per-coin research pages, analysis
  history with filters, report preview + JSON/CSV/MD export, system health,
  pipeline metrics, alerts, data quality, and settings.

## Screenshots

Production build, 1600×1000 (dark theme).

| Overview | Coin research |
|---|---|
| ![Overview](screenshots/01-overview.png) | ![Coin BTC](screenshots/02-coin-btc.png) |

| Analysis history | Reports |
|---|---|
| ![Analysis](screenshots/03-analysis.png) | ![Reports](screenshots/04-reports.png) |

| System health | Pipeline metrics |
|---|---|
| ![Health](screenshots/05-health.png) | ![Metrics](screenshots/06-metrics.png) |

| Alerts | Data quality |
|---|---|
| ![Alerts](screenshots/07-alerts.png) | ![Data quality](screenshots/08-dataquality.png) |

| Settings |
|---|
| ![Settings](screenshots/09-settings.png) |

## Installation

### Prerequisites

- Python 3.12
- Node.js 20+
- PostgreSQL (local instance, e.g. PostgreSQL 18)

### Backend setup

```bash
cd alphachatter

# 1. Virtual environment + dependencies
python -m venv venv
venv\Scripts\activate            # Windows
pip install -r requirements.txt

# 2. Environment
copy .env.example .env           # then fill in Reddit credentials + DB password

# 3. Create tables
python -m app.db.init_db

# 4. Verify the API boots
venv\Scripts\python.exe -m uvicorn app.api.main:app --host 127.0.0.1 --port 8000
# -> http://localhost:8000/docs
```

Free Reddit API credentials: create a "script" app at
https://www.reddit.com/prefs/apps (client id + secret go into `.env`).
StockTwits and Binance need no auth for the public endpoints used.

### Frontend setup

```bash
cd alphachatter-dashboard

npm install
copy .env.local.example .env.local   # optional; defaults to http://localhost:8000
npm run dev                          # http://localhost:3000
```

## Environment Variables

### Backend (`.env`) — see [.env.example](../alphachatter/.env.example)
| Variable | Required | Description |
|---|---|---|
| `REDDIT_CLIENT_ID` | yes | Reddit script app client id |
| `REDDIT_CLIENT_SECRET` | yes | Reddit script app secret |
| `REDDIT_USER_AGENT` | no | User agent string (default provided) |
| `DATABASE_URL` | yes | SQLAlchemy Postgres URL, e.g. `postgresql+psycopg2://postgres:pass@localhost:5432/crypto_sentiment` |
| `TRACKED_COINS` | no | Comma-separated list, default `BTC,ETH,SOL,XRP,DOGE` |
| `BINANCE_BASE_URL` | no | Default `https://api.binance.com` |
| `STOCKTWITS_BASE_URL` | no | Default `https://api.stocktwits.com/api/2` |

### Frontend (`.env.local`) — see [.env.local.example](.env.local.example)
| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | no | Backend base URL; defaults to `http://localhost:8000` |

> **Never commit `.env` / `.env.local`.** Both are gitignored; templates are the
> only env files in version control.

## Running Locally

1. Start the backend: `uvicorn app.api.main:app --host 127.0.0.1 --port 8000`
2. Start the frontend: `npm run dev` in `alphachatter-dashboard`
3. Open http://localhost:3000 (dashboard proxies all data from the backend)

To populate data manually before the scheduler is set up:

```bash
# one ingestion cycle (Reddit + StockTwits + Binance)
python scripts/run_ingestion.py

# score + aggregate
python -m app.sentiment.finbert_scorer
python -m app.analysis.aggregate

# daily research run for all coins
python scripts/run_analysis.py ALL
```

To register the Windows scheduled tasks (idempotent):

```powershell
schtasks /Create /TN "AlphaChatter\HourlyIngestion" /XML task_hourly_ingestion.xml /F
schtasks /Create /TN "AlphaChatter\HourlyScoring"   /XML task_hourly_scoring.xml   /F
schtasks /Create /TN "AlphaChatter\DailyAnalysis"   /XML task_daily_analysis.xml   /F
schtasks /Create /TN "AlphaChatter\HealthCheck"     /XML task_health_check.xml     /F
schtasks /Create /TN "AlphaChatter\Cleanup"         /XML task_cleanup.xml          /F
```

## API Overview

All endpoints are **read-only** — they serve stored data and never recompute
analysis or run checks on request. Interactive docs at `/docs`.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/coins` | Tracked coins |
| GET | `/coins/{coin}/overlay?hours=` | Aligned hourly sentiment + price series (default 168 h) |
| GET | `/analysis/latest` | Most recent stored result per coin |
| GET | `/analysis/history?coin=&limit=` | All stored runs, newest first |
| GET | `/analysis/{coin}?limit=` | History for one coin |
| GET | `/analysis/report/{coin}` | Latest report incl. full summary |
| GET | `/system/health?limit=` | Latest health result per component + history |
| GET | `/system/metrics?limit=` | Pipeline growth snapshots + delta |
| GET | `/system/alerts?limit=` | Open alerts first, then history |
| GET | `/system/data-quality` | Latest stored per-coin quality report |

`/coins/{coin}/analysis` exists for ad-hoc research runs (it is the only
computational endpoint and is **never called by the dashboard**).

## Research Methodology

For each coin, two aligned hourly series are built:
`sentiment[t]` (volume-weighted FinBERT mean) and `return[t]` (log return of
close price). The pipeline then tests lags from **−24 h to +24 h**:

- **Cross-correlation** — Pearson r at every lag (positive lag = sentiment
  leads price).
- **Multiple-comparison correction** — ~48 lags = 48 hypothesis tests, so
  p-values are Benjamini-Hochberg corrected to avoid noise-driven "signals".
- **Granger causality** — does past sentiment improve return prediction beyond
  past returns alone?
- **Walk-forward replication** — any lag that survives is re-checked on a
  held-out 30 % window; a lag that does not replicate is reported as
  "not replicated", not as a signal.

A minimum of **50 aligned hourly samples** is required per coin. The report
labels (`signal_strength`, `confidence`) and summary text are generated by
deterministic rules — no LLM anywhere in the pipeline. The summary explicitly
states when no reliable relationship was found.

## Performance Benchmark Summary

Measured on the production pipeline (2026-08-05, local PostgreSQL 18.4, CPU):

| Area | Result |
|---|---|
| Database queries | 0.7–2.5 ms avg (max 9.9 ms) |
| FinBERT inference | 122 ms avg / text; 1.9 s model load once per run |
| Pipeline stages | 1.2–4.3 s per stage; ~12 s total hourly cycle |
| API responses | 7–23 ms avg; p95 ≤ 40 ms |
| API server RSS | ~167 MB idle |
| Scoring process RSS | ~687 MB (transient, exits after each run) |

Full details: [reports/performance.md](../alphachatter/reports/performance.md).

## Roadmap

- **V2** — Forex (Alpha Vantage / Twelve Data) as a comparison asset class.
- **V3** — X / Telegram sources; near-real-time streaming.
- **V4** — Backtest confirmed signals on a quant backtesting engine.
- **V5** — Multi-source fusion + real-time alert notifications.

## License

Proprietary — all rights reserved. © 2026 Kalaiselvan. This project is not
licensed for redistribution without written permission.

## Author

**Kalaiselvan** — GitHub: [kalaiii2618](https://github.com/kalaiii2618)

---

AlphaChatter V1.0 · Release preparation phase · See
[RELEASE_NOTES_v1.0.md](RELEASE_NOTES_v1.0.md) for the full release summary.
