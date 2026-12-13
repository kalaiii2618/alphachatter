# AlphaChatter V1 — LinkedIn Launch Kit

Date: 2026-08-05

One professional launch post (~330 words) in the Problem → Solution →
Architecture → Technologies → Challenges → Results → Lessons → CTA structure.
Copy-paste ready; adjust the first line to your voice. Accompany with
`screenshots/01-overview.png` or `02-coin-btc.png` — dark UI stands out on
LinkedIn feeds.

---

## Launch Post

**AlphaChatter V1 — I built a system that answers one question honestly: does crypto social sentiment lead or lag price?**

**Problem.** Retail crypto traders rely on gut feel and paid "alpha" signals. The sentiment analyses that exist are usually black-box or statistically sloppy — single-lag correlations, no multiple-comparison correction, no out-of-sample validation. Nobody can tell if a signal is real or a lucky coin flip.

**Solution.** AlphaChatter is a self-hosted research platform that collects the evidence itself. Every hour it ingests Reddit and StockTwits posts plus Binance candles for BTC, ETH, SOL, XRP, and DOGE; scores sentiment locally with FinBERT (zero API cost); and runs a daily analysis across 49 lags (−24 h to +24 h) using Benjamini-Hochberg correction, Granger causality, and walk-forward replication. When the data can't support a claim, the report says exactly that — there are no fake answers.

**Architecture.** A Python/FastAPI backend owns all data and computation in PostgreSQL (8 tables, append-only research history) and exposes only read-only endpoints. A Next.js 15 dashboard is a pure consumer: 9 pages, dark-first UI, live charts.

**Technologies.** Python 3.12 · FastAPI · SQLAlchemy · PostgreSQL 18 · PyTorch/Transformers (FinBERT) · pandas · scipy · statsmodels · Next.js 15 · TypeScript · Tailwind v4 · TanStack Query · Recharts.

**Engineering challenges.** UTC-correct alignment between social timestamps and price candles; staying statistically honest across 49 simultaneous tests; building "not enough data yet" as a first-class state everywhere — pipeline, monitoring, and UI; idempotent hourly ingestion under retries; self-hosted observability with zero external monitoring services.

**Results.** 0.7–2.5 ms database queries, 122 ms per text FinBERT inference, API p95 ≤ 40 ms, ~12 s hourly pipeline cycle, 12 automated health checks, verified backup/restore drill, and a 12/12-route production build.

**Lesson learned.** Statistical rigor is a product feature. BH correction and out-of-sample validation aren't decorations — they're what separates "we tested 49 lags and found something" from "we found 2.5 false positives".

**Want it?** Full repo docs, architecture, deployment guide, and release notes are public. Check the comments for the repo link — and if you're building data pipelines or quant research tools, I'd love to connect.

---

## Posting tips

- Post between 8:00–10:00 AM local time (Tue–Thu) for best reach.
- Add 2–3 screenshots in the post (Overview + Coin research + Health).
- Tag relevant hashtags (3–5, not more): `#crypto #machinelearning #datascience #python #fastapi #nextjs #finance`.
- Pin the repo link in the **first comment** (LinkedIn ranks first comments well).
- 30–60 min after posting, reply to your own post with the methodology
  detail (49-lag design, walk-forward split) as a "deep dive" comment.
- Cross-post a shorter version to X/Twitter with the same screenshot.

---

## LinkedIn profile section (short version of TASK 4)

**AlphaChatter — Crypto Sentiment Research Platform (V1, released 2026)**
Built a self-hosted pipeline testing whether crypto social sentiment leads
or lags price: hourly Reddit/StockTwits/Binance ingestion, local FinBERT
scoring, 49-lag analysis with Benjamini-Hochberg correction and walk-forward
validation, read-only FastAPI, and a 9-page Next.js dashboard. FastAPI ·
PostgreSQL · PyTorch · Next.js 15.
