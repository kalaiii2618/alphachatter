# AlphaChatter V1 — Resume Project Entry

Date: 2026-08-05 · Status: released (V1.0.0-rc.2)

Copy-paste ready, ATS-friendly (clean bullets, no symbols inside the text,
standard section), sized to fit a "Projects" section.

---

## Project Title

**AlphaChatter — Crypto Sentiment-Price Research Platform (V1.0, 2026)**

## One-Line Summary

> End-to-end self-hosted platform that ingests Reddit/StockTwits/Binance data,
> applies statistical sentiment analysis (FinBERT, Granger causality,
> walk-forward validation), and serves a production Next.js dashboard.

## Resume Bullet Points

1. **Built a Python/FastAPI data pipeline** that ingests and deduplicates
   hourly Reddit + StockTwits posts and Binance OHLCV candles for 5 coins
   into PostgreSQL (8 tables, append-only research history) with a
   measurable-per-day production schedule (~12 s hourly cycle).
2. **Applied rigorous statistics to real data:** 49-lag cross-correlation
   (−24…+24 h) with Benjamini-Hochberg correction, Granger causality, and a
   70/30 walk-forward split; designed the pipeline to report "insufficient
   data" rather than invent signals.
3. **Built a 9-page Next.js 15 dashboard** (TypeScript, TanStack Query,
   Recharts, Tailwind v4) consuming a read-only FastAPI (10 endpoints);
   12/12 route production build, first Load JS 243–404 KB per route.
4. **Implemented self-hosting observability from scratch** — 12 automated
   components (health checks, 8 alert types, pipeline growth metrics,
   data-quality reports) stored hourly and served read-only; no external
   monitoring services.
5. **Optimized resource usage** — FinBERT sentiment inference on CPU at
   ~122 ms/post with model loaded once per run; made all ingestion idempotent
   via DB-level unique constraints to survive retries.

## Tech Stack (for the skills line)

Python 3.12 · FastAPI · SQLAlchemy 2.0 · PostgreSQL · PyTorch / Transformers
(FinBERT) · pandas · scipy · statsmodels · Next.js 15 · TypeScript · Tailwind
v4 · TanStack Query · Recharts · Windows Task Scheduler · pg_dump backups

## Key Engineering Achievements (metrics)

- 0.7–2.5 ms avg DB query latency (max 9.9 ms)
- 122 ms avg FinBERT inference per post; 1.9 s one-time model load
- API responses 7–23 ms avg; p95 ≤ 40 ms
- ~12 s total hourly pipeline cycle
- 12/12 production Next.js routes, 0 ESLint/TS errors
- Verified pg_dump → pg_restore drill, identical row counts on 7/7 tables

## Other Notes

- Language: English; author: Kalaiselvan
- Research methodology documented in `docs/architecture.md` §6 and
  `alphachatter/docs/analysis_pipeline.md`
- Release artifacts: `RELEASE_NOTES_v1.0.md`, `CHANGELOG.md`

## ATS-Friendly tips

- Paste the bullets into your resume without em-dashes or special chars if
  your ATS is strict (plain hyphens and ASCII quotes are safest).
- Adjust the "Dashboard — no external monitoring" bullet to highlight your
  strongest skill.
- Keep the section 4–6 lines total on your resume; use the full bullet text
  for interviews.