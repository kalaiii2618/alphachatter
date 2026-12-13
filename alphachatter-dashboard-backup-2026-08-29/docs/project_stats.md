# AlphaChatter V1 — Project Statistics

Date: 2026-08-05 · Measured at release (rc.2) · Truth sources: live codebase
counts, `requirements.txt`, `package.json`, `app/api/main.py`.

---

## Frontend (`alphachatter-dashboard/`)

| Statistic | Count |
|---|---|
| Static pages (`page.tsx`) | **9** |
| Route page layout wrappers | 2 (`app/layout.tsx`, `app/(dashboard)/layout.tsx`) |
| Supporting app files | 2 (`providers.tsx`, `not-found.tsx`) |
| Total components | **29** (14 dashboard + 15 `components/ui` primitives) |
| TS/TSX source files | 47 |
| LOC (app + components + lib, TS/TSX) | **4,886** |
| Global CSS LOC | 154 |

Routes: `/` (overview) · `/coin/[symbol]` · `/analysis` · `/reports` ·
`/settings` · `/system/health` · `/system/metrics` · `/system/alerts` ·
`/system/data-quality`

## API Endpoints Consumed

| # | Endpoint | Used by dashboard |
|---|---|---|
| 1 | `GET /coins` | yes |
| 2 | `GET /coins/{coin}/overlay` | yes |
| 3 | `GET /analysis/latest` | yes |
| 4 | `GET /analysis/history` | yes |
| 5 | `GET /analysis/{coin}` | yes |
| 6 | `GET /analysis/report/{coin}` | yes |
| 7 | `GET /system/health` | yes |
| 8 | `GET /system/metrics` | yes |
| 9 | `GET /system/alerts` | yes |
| 10 | `GET /system/data-quality` | yes |
| 11 | `GET /coins/{coin}/analysis` (ad-hoc) | **no** — never called by the dashboard |

**Endpoints total: 11 defined, 10 consumed read-only.**

## Backend

| Statistic | Count |
|---|---|
| Python files (`app/` + `scripts/`) | **28** |
| Backend LOC | **3,069** |
| App layers | 6 — `api`, `analysis`, `db`, `ingestion`, `monitoring`, `sentiment` |
| Scheduled pipeline scripts | 5 (`run_ingestion`, `run_analysis`, `health_check`, `data_quality`/`check_alerts`, `cleanup`) |
| Windows scheduled tasks | 5 (XML-defined) |

## Database

| Table | Purpose |
|---|---|
| `raw_posts` | Deduped social posts |
| `price_candles` | 1 h OHLCV per coin |
| `sentiment_scores` | Per-post FinBERT scores |
| `hourly_sentiment` | Volume-weighted hourly aggregates |
| `analysis_results` | Append-only research rows |
| `system_health` | Append-only check results |
| `pipeline_metrics` | Growth snapshots |
| `system_alerts` | Deduped alerts |

**Database tables: 8.**

## Documentation

| Location | Files |
|---|---|
| `alphachatter-dashboard/docs/` | architecture, deployment, portfolio, github_launch, linkedin_launch, demo_script, resume_project, case_study, project_stats, release_checklist (10) |
| `alphachatter-dashboard/` root | README.md, RELEASE_NOTES_v1.0.md, CHANGELOG.md, LAUNCH_REPORT.md (4) |
| `alphachatter/docs/` | analysis_pipeline, operations, v1_dashboard (+ archive/: v1_readiness, validation_report) (5 total) |
| `alphachatter/` root | README.md (1) |

**Documentation files: 20** (10 dashboard docs, 4 root, 5 backend docs, 1 backend root).

## Libraries used

Backend (`requirements.txt`, **18**): fastapi, uvicorn, pydantic,
pydantic-settings, python-dotenv, sqlalchemy, psycopg2-binary, alembic, praw,
requests, httpx, transformers, torch, scipy, pandas, numpy, statsmodels, typer

Frontend dependencies (**15**) + dev (**9**, = **24**): next, react,
react-dom, typescript, @tanstack/react-query, recharts, next-themes,
tailwindcss, @base-ui/react, lucide-react, date-fns, class-variance-authority,
clsx, tailwind-merge, tailwindcss-animate, tw-animate-css, shadcn,
@tailwindcss/postcss, eslint, eslint-config-next, @types/react,
@types/react-dom, @types/node, @eslint/eslintrc

## Run totals

- Scheduled pipeline scripts: 5 (`run_ingestion`, `run_analysis`,
  `health_check` + `data_quality` + `check_alerts`, `cleanup`)
- Windows scheduled tasks: 5 (XML-defined)
- Report export formats: JSON / CSV / Markdown
- Health check components: 12
- Timing benchmarks: DB 0.7–2.5 ms avg · FinBERT 122 ms/post · API p95 ≤ 40 ms
- Dataset at release: 4,773 rows (228 posts · 265 candles · 228 scores · 52 hourly buckets)

## Development Phases

| Phase | Scope |
|---|---|
| 1 · Foundation | FastAPI shell, config, Postgres schema (`app/db/models.py`) |
| 2 · Ingestion | Reddit + StockTwits scrapers, Binance klines, dedup constraints |
| 3 · Sentiment | FinBERT pipeline, hourly aggregation (UTC alignment) |
| 4 · Analysis | Lag correlation, BH correction, Granger, walk-forward, report export |
| 5 · Monitoring | Health checks, metrics snapshots, alerts, cleanup, backups |
| 6 · Dashboard | Next.js 15 app, 9 pages, query layer, charts, dark-first theme |
| 7 · Hardening | QA-fix pass: 9 defects fixed, TS/ESLint/build/routes verified, false-report conditions removed |
| 8 · Release prep | READMEs, env templates, repo cleanup, gitignore, docs suite |

## Timeline summary

| Date | Milestone |
|---|---|
| Phases 1–6 | Core development (no fixed external dates; sequential build-out) |
| 2026-08-05 | QA-hardening verification pass → `rc.1` → `rc.2` (CHANGELOG.md) |
| 2026-08-05 | Release-prep: READMEs, env templates, cleanup, docs (architecture/deployment/portfolio) |
| 2026-08-05 | Launch kit: GitHub/LinkedIn/demo/resume/case-study/stats/checklist + LAUNCH_REPORT.md |
| Next | `v1.0.0` tag + public GitHub release |