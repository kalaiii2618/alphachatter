# AlphaChatter

**Crypto sentiment → market research pipeline with statistical validation, monitoring, and a read-only research dashboard.**

AlphaChatter collects public crypto discussion data, scores it locally with FinBERT, aligns sentiment with market data, and runs a reproducible statistical analysis pipeline. Results are persisted as an append-only research history and exposed through a read-only FastAPI backend and a Next.js dashboard.

> **Research project, not a trading system.** AlphaChatter measures relationships in observed data; statistical association or Granger causality is not proof that sentiment causes price movement.

---

## What it does

```text
Reddit + StockTwits                Market data
        │                              │
        ▼                              ▼
   raw_posts                     price_candles
        │                              │
        ▼                              │
  Local FinBERT                         │
        │                              │
        ▼                              │
 sentiment_scores ◄────────────────────┘
        │
        ▼
 hourly_sentiment
        │
        ▼
 ┌──────────────────────────────────────────────┐
 │ Daily research                              │
 │ • aligned hourly series                     │
 │ • lagged cross-correlation                  │
 │ • Benjamini–Hochberg correction             │
 │ • Granger causality                         │
 │ • walk-forward / out-of-sample replication  │
 └──────────────────────────────────────────────┘
        │
        ▼
 analysis_results  ──►  FastAPI  ──►  Next.js dashboard
        │
        └──────────────► monitoring / metrics / alerts
```

## Core pipeline

### 1. Ingestion

Hourly jobs collect public Reddit and StockTwits posts and market candles for the configured coins. Posts are deduplicated by source and source post ID; market candles are unique per coin and timestamp.

### 2. Local sentiment scoring

Unscored posts are processed with a local FinBERT-based scorer. Each score stores its label, signed sentiment value, confidence, model name, and scoring timestamp. No paid LLM API is required for the sentiment stage.

### 3. Hourly aggregation

Post-level scores are rebuilt into `hourly_sentiment` buckets. The aggregate stores mean sentiment, post volume, bullish ratio, and the timestamp of the latest aggregation run.

### 4. Statistical research

The daily research job aligns hourly sentiment and market series and requires a minimum of **50 aligned samples** before a coin is analyzed. The documented pipeline evaluates: 

- lagged Pearson cross-correlation
- multiple-comparison correction using Benjamini–Hochberg
- Granger causality
- walk-forward / out-of-sample validation
- deterministic signal-strength and confidence classification

Completed runs are stored append-only in `analysis_results`, preserving the historical research record.

### 5. Monitoring

AlphaChatter also monitors its own operation: database connectivity, external dependencies, ingestion/scoring/aggregation/analysis freshness, disk usage, scheduler state, logs, and reports. Alert conditions are deduplicated while open and automatically resolved when the triggering condition clears.

---

## Dashboard

The repository includes a dedicated Next.js dashboard in `alphachatter-dashboard/`. It consumes the read-only API and exposes views for: 

- Overview
- Analysis
- Coin detail
- Reports
- System health
- System metrics
- System alerts
- Data quality
- Settings

**Frontend stack:** Next.js 15, React 19, TypeScript, Tailwind CSS, Recharts, TanStack Query/Table, Radix UI, and Zustand.

---

## Backend architecture

```text
app/
├── api/          Read-only FastAPI endpoints
├── analysis/     Aggregation, correlation, research summarization
├── db/           SQLAlchemy models, sessions, initialization, migrations
├── ingestion/    Reddit, StockTwits, and market-data ingestion
├── monitoring/   Health checks, metrics, alert persistence
└── sentiment/    Local FinBERT scoring

scripts/          Runnable pipeline stages and operational jobs
docs/             Current technical and operational documentation
reports/          Research/performance reports
.github/workflows GitHub Actions automation
```

The canonical backend lives at the repository root under `app/`. Historical/duplicate backend content has been consolidated so there is one source of truth.

---

## Data model

The backend currently persists the following core tables:

| Table | Purpose |
|---|---|
| `raw_posts` | Deduplicated social posts |
| `price_candles` | Hourly market OHLCV data |
| `sentiment_scores` | Per-post FinBERT results |
| `hourly_sentiment` | Hourly aggregated sentiment |
| `analysis_results` | Append-only statistical research results |
| `system_health` | Health-check history |
| `pipeline_metrics` | Pipeline growth/runtime snapshots |
| `system_alerts` | Deduplicated operational alerts |

Database changes are tracked under `app/db/migrations/`.

---

## API

The API is intentionally **read-only**. It serves persisted research and operational state rather than recomputing analysis on request.

Run it locally:

```bash
python -m uvicorn app.api.main:app --host 127.0.0.1 --port 8000
```

The dashboard runs on port `3000` and talks to the backend API.

---

## Quick start

### Backend

Requirements: Python 3.12 and PostgreSQL.

```bash
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt

copy .env.example .env
python -m app.db.init_db
python -m uvicorn app.api.main:app --host 127.0.0.1 --port 8000
```

Configure the required environment variables in `.env`, including Reddit credentials, `DATABASE_URL`, tracked coins, and the configured market-data/API base URLs. **Never commit `.env`.**

### Dashboard

```bash
cd alphachatter-dashboard
npm install
npm run dev
```

Open the dashboard at `http://localhost:3000`.

---

## Manual pipeline commands

| Command | Purpose |
|---|---|
| `python scripts/run_ingestion.py` | Run one ingestion cycle |
| `python -m app.sentiment.finbert_scorer` | Score unscored posts locally |
| `python -m app.analysis.aggregate` | Rebuild hourly sentiment aggregates |
| `python scripts/run_analysis.py ALL` | Run daily research for tracked coins |
| `python scripts/health_check.py` | Run and persist health checks |
| `python scripts/data_quality.py` | Generate per-coin data-quality results |
| `python scripts/check_alerts.py` | Evaluate and persist operational alerts |
| `python scripts/cleanup.py` | Compress old logs and clean temporary reports |

---

## Automation

The repository contains both GitHub Actions workflows and Windows Task Scheduler definitions for the operational pipeline. The scheduled stages cover ingestion, scoring, analysis, health checks, and cleanup.

See [`docs/operations.md`](docs/operations.md) for registration, monitoring, recovery, and operational procedures.

---

## Research methodology

The canonical technical description of the analysis pipeline is [`docs/analysis_pipeline.md`](docs/analysis_pipeline.md). It documents the alignment rules, minimum sample threshold, lag analysis, multiple-comparison correction, Granger testing, walk-forward validation, result storage, and API behavior.

For operational behavior, see [`docs/operations.md`](docs/operations.md). Historical readiness and validation material is retained under `docs/archive/`.

---

## Reproducibility and design principles

- **Append-only research history:** completed analyses are retained rather than overwritten.
- **Deterministic summaries:** research summaries are generated from stored statistics and rules.
- **Local sentiment inference:** the sentiment stage does not depend on a paid LLM API.
- **Explicit data sufficiency:** insufficient samples are reported rather than silently analyzed.
- **Read-only serving layer:** API requests expose stored results and do not mutate research state.
- **Self-monitoring:** pipeline freshness and infrastructure health are persisted as data.
- **Idempotent operational stages:** ingestion/aggregation and scheduled jobs are designed to be safely rerun within their documented constraints.

---

## Limitations

AlphaChatter is an observational research system. Results can be affected by source availability, missing data, market regime changes, sample size, model behavior, and the assumptions of the statistical tests. A statistically significant relationship is not, by itself, a deployable trading edge.

The project should therefore be evaluated on **reproducibility, statistical discipline, and evidence accumulation**, not on isolated backtest-style numbers.

---

## Repository map

```text
AlphaChatter/
├── .github/workflows/        # CI / scheduled automation
├── app/                      # Canonical Python backend
├── alphachatter-dashboard/   # Next.js research dashboard
├── docs/                     # Technical and operational documentation
├── reports/                  # Generated research/performance reports
├── scripts/                  # Operational pipeline entry points
├── .env.example              # Environment template
├── requirements.txt          # Python dependencies
└── task_*.xml                # Windows Task Scheduler definitions
```

---

## Status

AlphaChatter is an active research project. The current repository contains the ingestion, local sentiment scoring, aggregation, statistical analysis, monitoring, API, automation, and dashboard layers described above.

Built as a research system first: **collect → score → align → test → validate → persist → observe.**
