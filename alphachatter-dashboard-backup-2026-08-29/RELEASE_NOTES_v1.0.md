# AlphaChatter V1.0 — Release Notes

**Version:** 1.0.0-rc.2 · **Date:** 2026-08-05 · **Status:** Release candidate → release-ready

AlphaChatter V1.0 is a complete, self-hosted crypto sentiment-price research
system: hourly multi-source ingestion, local FinBERT scoring, statistically
rigorous daily analysis, self-monitoring, and a production dashboard.

---

## Major Features

### Backend (`alphachatter/`)
- **Multi-source ingestion** — Reddit (PRAW) + StockTwits posts and Binance
  1-hour OHLCV candles for BTC, ETH, SOL, XRP, DOGE; deduplicated by
  `(source, source_post_id)` and `(coin, open_time)`.
- **Local FinBERT sentiment** — `ProsusAI/finbert` scoring (bullish/bearish/
  neutral, −1…+1) with zero per-call cost; ~122 ms/text on CPU.
- **Hourly aggregation** — UTC-correct, volume-weighted `hourly_sentiment`
  with post counts and bullish ratio.
- **Rigorous research pipeline** — cross-correlation over lags −24…+24 h,
  Benjamini-Hochberg multiple-comparison correction, Granger causality,
  walk-forward out-of-sample replication; 50-sample minimum; honest null
  results; append-only `analysis_results` history.
- **Read-only FastAPI** — 10 endpoints over stored data; analysis and checks
  are never executed on request; reports exported as JSON/CSV/Markdown.
- **Self-monitoring** — 12 health checks hourly, pipeline growth snapshots,
  per-coin data-quality reports, deduplicated alert engine (8 alert types).

### Dashboard (`alphachatter-dashboard/`)
- Dark-first Next.js 15 dashboard: Overview, per-coin research pages, Analysis
  history with filters, Reports with preview + JSON/CSV/MD export, System
  Health, Pipeline Metrics, Alerts, Data Quality, Settings.
- TanStack Query data layer (15 s stale time), typed API client with friendly
  error/empty states, Recharts overlays aligned by UTC hour, responsive
  sidebar/top-nav, light/dark toggle.
- Production build: 12/12 static routes, TypeScript + ESLint clean.

### Scheduler & Ops
- 5 Windows Task Scheduler tasks (hourly ingestion/scoring/health, daily
  analysis, weekly cleanup) with PowerShell wrappers and per-day logs.
- Backup/restore drill verified end-to-end (2026-08-05).

---

## Performance

Measured against the live production pipeline (2026-08-05, local PostgreSQL
18.4, CPU): see `reports/performance.md` for full numbers.

| Area | Result |
|---|---|
| Database queries | 0.7–2.5 ms avg (max 9.9 ms) |
| FinBERT inference | 122 ms avg/text; 1.9 s model load (once per run) |
| Pipeline stages | 1.2–4.3 s each; ~12 s total hourly cycle |
| API response times | 7–23 ms avg; p95 ≤ 40 ms |
| API server memory | ~167 MB RSS idle |
| Dashboard bundles | First Load JS 243–404 KB per route (shared 208 KB) |

---

## Known Limitations

- **No notification integrations yet** — alerts are stored and visible in the
  dashboard/API, not pushed (email/webhook).
- **Analysis freshness** — with fewer than 50 aligned hourly samples per coin
  (current state: ~46–47 hours collected), the daily run reports
  `insufficient_data`; this is expected behavior until enough history exists.
- **Reddit/StockTwits volume** — social posts are sparse (~1–10/hour across
  all coins); low sentiment coverage shows as WARNING in data quality.
- **Single-machine deployment** — the reference deployment runs locally on
  Windows; container/cloud deployment is documented but not yet exercised.
- **No auth on the API** — designed for loopback/trusted-network use; bind to
  127.0.0.1 and expose only the dashboard publicly.
- **Backend not yet a git repository** — the dashboard folder is versioned;
  the backend folder has no `.git` (cleanup, `.gitignore` and docs are ready).

---

## Future Roadmap

- **V2** — Forex (Alpha Vantage / Twelve Data) comparison asset class.
- **V3** — X / Telegram sources; near-real-time streaming.
- **V4** — Backtesting of confirmed signals on a quant engine.
- **V5** — Multi-source fusion + real-time alert notifications.

---

## Breaking Changes

None. This is the first release (V1.0); there are no prior versions to break.
All current behavior (endpoints, schema, dashboard routes) is the compatibility
baseline for V1.x.

---

## Deployment Notes

- **Requirements:** Python 3.12, Node.js 20+, PostgreSQL 18+ (local).
- **Backend:** `pip install -r requirements.txt` → `copy .env.example .env`
  → `python -m app.db.init_db` → `uvicorn app.api.main:app --host 127.0.0.1 --port 8000`.
- **Dashboard:** `npm ci` → `copy .env.local.example .env.local` →
  `npm run build` → `npm start` (port 3000).
- **Scheduler:** register the 5 `task_*.xml` tasks via `schtasks /Create`.
- **Secrets:** `.env` / `.env.local` are gitignored; keep one copy outside the repo.
- **Backup:** daily `pg_dump -Fc` to `backups/` (30-day retention); restore
  via `pg_restore --no-owner`.
- Full guide: `docs/deployment.md`; operations playbooks:
  `alphachatter/docs/operations.md`.
