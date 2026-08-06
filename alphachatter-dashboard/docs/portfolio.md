# AlphaChatter V1 — Portfolio

Date: 2026-08-05 · Status: released (V1.0.0-rc.2)

---

## Project Summary

AlphaChatter is a self-hosted research platform that tests a specific
hypothesis with real data: **does crypto social sentiment (Reddit + StockTwits)
statistically lead or lag price movements?** It ingests posts and hourly price
data for BTC, ETH, SOL, XRP, and DOGE, scores sentiment locally with a
fine-tuned financial transformer (FinBERT), and runs a daily, statistically
rigorous correlation analysis — producing an honest, append-only record of
what the data supports and what it does not.

The system is built around a principle: **no fake answers**. When fewer than
50 aligned hours of data exist, the pipeline reports `insufficient_data`
instead of manufacturing a result; when no lag survives multiple-comparison
correction and out-of-sample replication, the report says so.

---

## Problem

- Retail crypto traders rely on gut feel, paid "alpha" signals, and YouTubers —
  not testable evidence.
- Sentiment analyses that exist are either black-box (no reproducibility) or
  statistically sloppy: single-lag correlation at 0.05 without multiple-
  comparison correction, no out-of-sample validation, survivorship by
  cherry-picking lags.
- Free-tier API sentiment services are rate-limited and costly; a local
  FinBERT model removes that constraint entirely.

## Solution

A self-contained pipeline that:

1. **Collects hourly** — Reddit and StockTwits posts plus Binance 1-hour
   candles, deduplicated at the source.
2. **Scores locally** — FinBERT (`ProsusAI/finbert`) inference on CPU, ~122 ms
   per post, no per-call cost, no data leaving the machine.
3. **Analyzes honestly** — cross-correlation across 49 lags (−24 h…+24 h)
   with Benjamini-Hochberg correction, Granger causality, and a walk-forward
   70/30 out-of-sample split; only lags that replicate are reported.
4. **Self-monitors** — 12 health checks, growth metrics, per-coin data
   quality, and a deduplicated alert engine, all visible in the dashboard.
5. **Presents cleanly** — a dark-first Next.js dashboard with per-coin
   research pages, overlay charts, report export (JSON/CSV/MD), and full
   system status.

## Architecture

Two-process, single-machine design: a Python/FastAPI backend owns all data
(PostgreSQL) and computation; a Next.js dashboard is a pure read-only consumer.

```
External sources (Reddit, StockTwits, Binance)
        │  hourly
        ▼
Scheduler ──► ingestion ──► FinBERT scoring ──► hourly aggregation
        │                                        │
        │                daily analysis (lags, Granger, walk-forward)
        │                                        │
        ▼                                        ▼
FastAPI (read-only, 127.0.0.1:8000) ◄── PostgreSQL (8 tables)
        │
        ▼
Next.js dashboard (localhost:3000)
```

Design rules that shaped the code: append-only stores, isolated pipeline
stages (one failing coin never aborts the cycle), deterministic report text
(no LLM in the loop), and an API that never recomputes anything on request.

Full details: `docs/architecture.md`, `alphachatter/docs/analysis_pipeline.md`.

---

## Key Features

- **Research pipeline with a spine** — 49-lag cross-correlation,
  Benjamini-Hochberg correction, Granger causality, walk-forward replication,
  50-sample minimum, UTC-correct alignment.
- **Local, free sentiment** — FinBERT on CPU; zero API cost, ~122 ms/post.
- **Deterministic report generator** — human-readable Markdown, CSV, and JSON
  exports per coin per day with explicit signal/confidence labels.
- **Self-monitoring by design** — health, metrics, alerts, and data quality
  stored hourly and served read-only; no external monitoring dependency.
- **Production dashboard** — 12/12 static routes, TypeScript-clean, ~243–404 KB
  route JS, dark-first UI, 9-page UX covering every backend endpoint.
- **Operable** — 5 scheduled tasks, per-day logs, weekly cleanup, verified
  backup/restore, 0.7–2.5 ms DB queries.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.12, FastAPI 0.115, uvicorn, SQLAlchemy 2.0, Pydantic v2, pydantic-settings |
| ML | Transformers 4.44, PyTorch 2.4, FinBERT (`ProsusAI/finbert`) |
| Data | pandas, numpy, scipy (stats), statsmodels (Granger), PostgreSQL 18 |
| Ingestion | praw (Reddit), requests (StockTwits, Binance) |
| Frontend | Next.js 15.5 (App Router, Turbopack), React 19, TypeScript, Tailwind v4, Base UI v4, TanStack Query 5, Recharts 3, lucide-react |
| Ops | Windows Task Scheduler (XML-registered tasks), PowerShell wrappers, pg_dump backups |

---

## Engineering Challenges

1. **Timezone alignment** — StockTwits timestamps arrive with `+05:30`
   offsets; sentiment had to be bucketed by UTC hour and joined to Binance
   `open_time` on the exact UTC hour key (`Math.floor(ts / 3_600_000)`),
   else every analysis would be off-by-hour. Documented in `aggregate.py`.
2. **Multiple-comparison honesty** — testing 49 lags at α=0.05 guarantees ~2.5
   false positives per coin/day; adopting Benjamini-Hochberg correction plus
   walk-forward replication made reports defensible.
3. **Dedup under retries** — hourly ingestion must be idempotent; uniqueness
   enforced at the DB layer (`(source, source_post_id)`, `(coin, open_time)`)
   so reruns never double-count.
4. **Freshness vs. cold start** — the analysis requires ≥ 50 aligned hours
   (~2+ days); the entire pipeline, monitoring thresholds, and dashboard UX
   had to treat "not enough data yet" as a first-class state, not an error.
5. **Cost-free inference on CPU** — ~687 MB RSS for the scorer is acceptable
   for one hourly run; model load (1.9 s) happens once per run, not per post.
6. **Self-hosted observability** — no external monitoring; health state lives
   in the same Postgres and surfaces through the API, keeping ops to one box.

## Results

- **Runtime performance:** DB queries 0.7–2.5 ms avg; FinBERT 122 ms/text;
  hourly cycle ~12 s; API p95 ≤ 40 ms (see `alphachatter/reports/performance.md`).
- **Data engineering:** fully idempotent hourly pipeline across 5 coins,
  2 social sources, 1 price source; alert engine deduplicates open incidents.
- **Code quality:** TypeScript strict + ESLint 0 errors; Next.js production
  build 12/12 routes; production smoke test of all routes passed.
- **Recoverability:** `pg_dump`/`pg_restore` drill verified identical row
  counts across all 7 tables (2026-08-05).
- **Status at release:** 4,773 total rows ingested (228 posts, 265 candles,
  228 scores, 52 hourly buckets, 0 analysis rows yet — analysis results begin
  once per-coin history reaches 50 aligned hours).

## Learning Outcomes

- **Statistical rigor is a product feature.** The BH correction and
  out-of-sample check aren't decorations — they are what separates "we tested
  49 lags and found something" from "we tested 49 lags and found 2.5 false
  positives".
- **Build the "not enough data" state first.** Every layer (pipeline,
  thresholds, dashboard) needed a graceful insufficient-data path; handling it
  late would have been rework.
- **Append-only beats overwrite.** Analysis history, health rows, and alerts
  as append-only tables made the system auditable and the dashboard trivial
  (no diffing logic).
- **A read-only API is a stress-free API.** With computation isolated in
  scheduled jobs, the HTTP layer stayed fast (p95 ≤ 40 ms) and safe to expose.
- **Self-hosted monitoring removes the biggest ops tax.** Storing health
  where the data lives eliminated an entire class of integration problems.

---

*Project by Kalaiselvan (github.com/kalaiii2618). Repository: private, V1.0
release-ready. See `RELEASE_NOTES_v1.0.md` and `docs/architecture.md`.*
