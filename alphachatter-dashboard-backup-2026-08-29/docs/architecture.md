# AlphaChatter V1 — Architecture

Date: 2026-08-05 · Status: released (V1.0.0-rc.2)

This document describes the complete AlphaChatter system: the Python/FastAPI
backend (`alphachatter/`), the Next.js dashboard (`alphachatter-dashboard/`),
the PostgreSQL schema, the data pipeline, monitoring, and backup strategy.

---

## 1. System Diagram

```mermaid
flowchart TB
    subgraph Ext["External Sources"]
        R["Reddit (PRAW)"]
        S["StockTwits (public)"]
        B["Binance (public REST)"]
    end

    subgraph App["AlphaChatter Backend — FastAPI, Python 3.12"]
        ING["ingest_hourly.ps1 → run_ingestion.py"]
        SCR["score_hourly.ps1 → finbert_scorer.py + aggregate.py"]
        ANL["analyze_daily.ps1 → run_analysis.py"]
        HCH["health_hourly.ps1 → health_check.py + data_quality.py + check_alerts.py"]
        CLN["cleanup_weekly.ps1 → cleanup.py"]
        API["app/api/main.py (read-only)"]
    end

    subgraph DB["PostgreSQL — crypto_sentiment"]
        T1["raw_posts"]
        T2["price_candles"]
        T3["sentiment_scores"]
        T4["hourly_sentiment"]
        T5["analysis_results"]
        T6["system_health"]
        T7["pipeline_metrics"]
        T8["system_alerts"]
    end

    subgraph Out["Outputs"]
        FILES["reports/*.json|csv|md + reports/data_quality/*.json"]
        LOGS["logs/*_YYYY-MM-DD.log"]
        DASH["AlphaChatter Dashboard (Next.js 15, :3000)"]
    end

    R --> ING; S --> ING; B --> ING
    ING --> T1; ING --> T2
    T1 --> SCR --> T3
    T3 --> SCR --> T4
    T4 --> ANL; T2 --> ANL
    ANL --> T5; ANL --> FILES
    HCH --> T6; HCH --> T7; HCH --> T8
    HCH --> FILES; HCH --> LOGS
    ING --> LOGS; SCR --> LOGS; ANL --> LOGS
    CLN --> FILES; CLN --> LOGS
    T1 --> API; T2 --> API; T4 --> API; T5 --> API; T6 --> API; T7 --> API; T8 --> API
    API --> DASH
```

**Runtime layout**

| Component | Location | Port / schedule |
|---|---|---|
| FastAPI backend | `alphachatter/` | 127.0.0.1:8000 |
| Next.js dashboard | `alphachatter-dashboard/` | localhost:3000 |
| PostgreSQL | local service | 5432, database `crypto_sentiment` |
| Task Scheduler | `AlphaChatter\` folder | hourly / daily / weekly (see §6) |

---

## 2. Frontend Architecture

The dashboard is a Next.js 15 App Router application (Turbopack), fully
client-rendered pages backed by TanStack Query.

```
alphachatter-dashboard/
├── app/
│   ├── layout.tsx / providers.tsx       root layout, QueryClient + ThemeProvider
│   ├── not-found.tsx                    custom 404
│   └── (dashboard)/
│       ├── layout.tsx                   sidebar + top-nav shell
│       ├── page.tsx                     / overview
│       ├── coin/[symbol]/page.tsx       per-coin research page
│       ├── analysis/page.tsx            history + filters
│       ├── reports/page.tsx             report cards + preview dialog + export
│       ├── settings/page.tsx            appearance + API info
│       └── system/{health,metrics,alerts,data-quality}/page.tsx
├── components/        dashboard components + shadcn/ui (Base UI v4) primitives
└── lib/
    ├── types.ts       backend response interfaces
    ├── api.ts         fetch wrapper + typed endpoints
    ├── hooks.ts       TanStack Query hooks (15 s stale time)
    ├── utils.ts       formatters, readiness check, CSV builder, download helper
    └── navigation.ts  coins + nav metadata
```

Key design decisions:

- **Read-only consumer.** Every endpoint used is read-only; the dashboard never
  triggers analysis or checks. `lib/api.ts` throws typed `ApiError` with the
  backend's `detail` for friendly error states.
- **Insufficient-data UX.** With fewer than 50 aligned hourly samples the
  coin/analysis/reports pages render a "0 of 50 required samples" progress
  empty state instead of erroring; exports are disabled until a result exists.
- **Dark-first theming.** `#0B0F19` background, design tokens in
  `app/globals.css`; next-themes toggle for light mode.
- **Chart alignment.** Sentiment (FinBERT, `+05:30`-labelled hours) is matched
  to price by UTC hour key (`Math.floor(ts / 3_600_000)`) in
  `sentiment-price-overlay.tsx`; charts render with Recharts dual axes.
- **Code splitting.** Recharts growth charts are `next/dynamic` (ssr:false);
  `/system/metrics` ships ~4 KB route JS.

Routes → data sources (all via `NEXT_PUBLIC_API_URL`, default
`http://localhost:8000`):

| Route | Backend endpoints |
|---|---|
| `/` | `/system/metrics`, `/system/health`, `/system/alerts`, `/coins/{c}/overlay`, `/analysis/latest` |
| `/coin/[symbol]` | `/coins/{c}/overlay`, `/analysis/report/{c}`, `/analysis/{c}` |
| `/analysis` | `/analysis/history` |
| `/reports` | `/analysis/latest` + client-side JSON/CSV/MD export |
| `/system/health` | `/system/health` |
| `/system/metrics` | `/system/metrics` |
| `/system/alerts` | `/system/alerts` |
| `/system/data-quality` | `/system/data-quality` |
| `/settings` | `/system/health`, `/coins` |

---

## 3. Backend Architecture

The backend is a small, layered FastAPI application. Scripts (scheduler
entrypoints) drive the pipeline; the API only reads stored state.

```
alphachatter/
├── app/
│   ├── api/main.py          # FastAPI app, read-only endpoints, CORS for :3000
│   ├── analysis/
│   │   ├── correlation.py   # aligned series, lag cross-correlation, BH correction,
│   │   │                    # Granger causality, walk-forward split
│   │   ├── aggregate.py     # per-post scores -> hourly_sentiment (UTC buckets)
│   │   └── summarizer.py    # deterministic labels (signal, confidence) + report text
│   ├── db/
│   │   ├── models.py        # 8 SQLAlchemy tables
│   │   ├── session.py       # engine + session factory (pool_pre_ping)
│   │   ├── init_db.py       # idempotent create_all
│   │   └── migrations/      # canonical SQL for analysis + monitoring tables
│   ├── ingestion/
│   │   ├── reddit_scraper.py      # PRAW, subreddits per coin, dedup by post id
│   │   ├── stocktwits_scraper.py  # public streams, browser UA, dedup
│   │   └── binance_price.py       # 1h OHLCV klines, upsert by (coin, open_time)
│   ├── monitoring/
│   │   ├── checks.py        # check primitives: DB, sources, freshness, disk, dirs
│   │   └── store.py         # append health rows, metrics snapshots, deduped alerts
│   ├── sentiment/finbert_scorer.py  # local FinBERT pipeline over unscored posts
│   └── config.py            # pydantic-settings, env-driven
└── scripts/                 # run_ingestion, run_analysis, health_check,
                             # data_quality, check_alerts, cleanup + .ps1 wrappers
```

Principles:

- **Append-only stores.** `analysis_results`, `system_health`,
  `pipeline_metrics`, `system_alerts` never overwrite; history is the durable
  record and the API serves it directly.
- **Short-lived sessions.** Every module opens a session and closes it in a
  `finally` block; no global transaction state.
- **Isolated stages.** Each script runs in its own process; one failing stage
  never aborts the cycle (each coin runs in its own try/except).
- **No LLM in reports.** Summary text is generated deterministically from the
  statistics (`summarizer.py`).

---

## 4. Database

Schema: `app/db/models.py` (canonical SQL in `app/db/migrations/`).

| Table | Purpose | Key constraints / indexes |
|---|---|---|
| `raw_posts` | Every scraped post, deduped | unique `(source, source_post_id)`; index `(coin, created_at)` |
| `price_candles` | 1h OHLCV per coin (Binance) | unique `(coin, open_time)`; index `(coin, open_time)` |
| `sentiment_scores` | Per-post FinBERT score | unique `post_id`; `label` + signed `score` (−1…+1) |
| `hourly_sentiment` | Volume-weighted hourly mean per coin | unique `(coin, hour)`; `bullish_ratio`, `post_count` |
| `analysis_results` | Append-only research runs | index `(coin, generated_at)`; nullable stats until 50 samples |
| `system_health` | Append-only check results | index `(checked_at)`; PASS/WARNING/ERROR + `duration_ms` |
| `pipeline_metrics` | Table-count snapshots per run | index `(recorded_at)`; `rows_added` delta vs previous |
| `system_alerts` | Append-only alerts (deduped by open state) | index `(created_at)`; `is_open` |

Consistency rules:

- All timestamps are `timestamptz`; aggregation floors to **UTC** hours
  (see the timezone pitfall documented in `aggregate.py`).
- Unique constraints are the dedup mechanism for ingestion and aggregation.
- `analysis_results` rows are never updated or deleted; `raw_posts` and
  `price_candles` are never deleted automatically.

---

## 5. API Flow

```
Browser (Next.js :3000)
   │  fetch (lib/api.ts)
   ▼
FastAPI :8000  ── CORS allow: http://localhost:3000
   │
   ├── GET /coins/{coin}/overlay?hours=168
   │     └─ hourly_sentiment + price_candles, asc by hour, limit hours
   ├── GET /analysis/latest | /history | /{coin} | /report/{coin}
   │     └─ stored analysis_results rows only (404 if none for the coin)
   ├── GET /system/health | /metrics | /alerts | /data-quality
   │     └─ stored monitoring rows / latest data-quality JSON report
   │
   └── response: JSON (FastAPI pydantic/typing serialization)
```

Rules enforced at the API layer:

- **Read-only:** analysis is never recomputed and checks are never executed on
  request (the docstring of every endpoint says so explicitly).
- **404 semantics:** missing data (`no rows yet`, `Report not yet generated`,
  `No data-quality reports stored yet`) returns 404 with a human-readable
  `detail`; the dashboard converts these into empty states.
- **One computational exception:** `GET /coins/{coin}/analysis` runs the
  research pipeline on demand (ad-hoc use; the dashboard never calls it).

---

## 6. Data Pipeline

One cycle per hour, orchestrated by Windows Task Scheduler (`AlphaChatter\`
folder). Registration XML files live in `alphachatter/task_*.xml`.

| Task | Trigger | Runs | Writes |
|---|---|---|---|
| `HourlyIngestion` | hourly `:00` | `ingest_hourly.ps1` → `run_ingestion.py` | `raw_posts`, `price_candles` |
| `HourlyScoring` | hourly `:15` | `score_hourly.ps1` → `finbert_scorer.py` + `aggregate.py` | `sentiment_scores`, `hourly_sentiment` |
| `DailyAnalysis` | daily 01:00 | `analyze_daily.ps1` → `run_analysis.py ALL` | `analysis_results`, `reports/{COIN}_{date}.{json,csv,md}` |
| `HealthCheck` | hourly `:30` | `health_hourly.ps1` → `health_check.py` + `data_quality.py` + `check_alerts.py` | `system_health`, `pipeline_metrics`, `system_alerts`, `reports/data_quality/` |
| `Cleanup` | Sun 03:00 | `cleanup_weekly.ps1` → `cleanup.py` | compress logs > 30 d, purge temp reports > 90 d |

Analysis flow per coin (`run_analysis.py`):

1. Load aligned hourly sentiment + price (log returns) — `_load_series`.
2. Require ≥ **50 aligned samples**; below threshold → `insufficient_data`
   report (exported, not stored; never crashes).
3. Cross-correlate lags −24…+24 h; BH-correct p-values; Granger f-test;
   walk-forward replication on the held-out 30 % window.
4. Derive `best_lag`, `correlation`, `correlation_pvalue`, `granger_pvalue`,
   `walk_forward_score`, `signal_strength`, `confidence`, `summary`.
5. Store append-only row; export JSON / CSV / Markdown.

Sign convention: `best_lag > 0` ⇒ sentiment **leads** price; `< 0` ⇒
sentiment **lags** (reactive); `None` ⇒ no signal survived both checks.

---

## 7. Monitoring

All monitoring is self-contained: results are stored in Postgres and served
by the read-only API. No external monitoring services.

| Endpoint | Backing table | What it exposes |
|---|---|---|
| `GET /system/health` | `system_health` | Latest result per component (12 checks), history, `latest_run` |
| `GET /system/metrics` | `pipeline_metrics` | Latest snapshot + `delta_vs_previous` growth |
| `GET /system/alerts` | `system_alerts` | Open alerts first (deduped per incident), then history |
| `GET /system/data-quality` | `reports/data_quality/*.json` | Latest per-coin quality report |

Components checked hourly (PASS / WARNING / ERROR): Database, Binance,
StockTwits, Reddit, Scheduler, Ingestion, Sentiment, Aggregation, Analysis
freshness, Disk, LogDir, ReportDir. Freshness thresholds: 3 h warn / 6 h error
for ingestion–aggregation; 36 h / 72 h for the daily analysis.

Alert engine (`check_alerts.py`) fires `critical` (pipeline not producing
data) and `warning` (degradation) alerts; a persistent condition is not
re-alerted while an open alert of the same type exists. Resolution is manual
(`UPDATE system_alerts SET is_open = FALSE ...`).

Expected steady state: all checks PASS except Analysis until the first daily
run completes (needs ≥ 50 aligned hours per coin) — that is expected behavior.

---

## 8. Backup Strategy

- **Database (durable record).** Daily `pg_dump -Fc` to `backups/`; keep
  30 days. The tables that matter: `analysis_results`, `raw_posts`,
  `price_candles`. Restore: `pg_restore --no-owner -d crypto_sentiment <dump>`.
  Restore drill verified end-to-end on 2026-08-05 (identical row counts across
  all 7 tables).
- **Files.** `reports/` and `logs/` are regenerated by the pipeline and
  compressed/purged by Cleanup — no backup needed. Weekly files zip to
  `backups/files_YYYY-MM-DD.zip` if a snapshot is desired.
- **Secrets.** `.env` is the only credentials file; keep one copy outside the
  repo. It is gitignored (`alphachatter/.gitignore`).
- **Code.** The dashboard folder is a git repo; the backend folder is not yet
  version-controlled — initialize a repo there before pushing to GitHub
  (see deployment notes).

---

## 9. Failure Recovery (short form)

| Symptom | First action |
|---|---|
| `stale_ingestion/scoring/aggregation` alert | Run `ingest_hourly.ps1` / `score_hourly.ps1` manually; check today's log |
| `stale_analysis` | `python scripts/run_analysis.py ALL`; likely insufficient data |
| `database_unreachable` | Check Postgres service, then `.env` `DATABASE_URL` |
| Clock-skew data errors | `w32tm /resync`; fix future-dated rows |
| API down | `uvicorn app.api.main:app --host 127.0.0.1 --port 8000` |

Full playbooks: `alphachatter/docs/operations.md`.
