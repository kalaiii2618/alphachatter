# AlphaChatter V1 — Demo Script (5–7 min)

Date: 2026-08-05 · Presenter: Kalaiselvan

Timings are targets. Screens needed: Overview, Coin research, Health, Reports,
terminal (for deployment). Use `screenshots/*.png` as a fallback live backup.

---

## 1. Project Introduction — 0:45

> "AlphaChatter is a self-hosted research platform that tests one specific
> hypothesis with real data: does crypto social sentiment lead or lag price?
> I found most sentiment products are either black-box or statistically
> sloppy — single-lag correlations with no correction for testing 49 lags at
> once. So I built the whole pipeline myself, and I made 'honesty' a feature:
> when the data isn't sufficient, the system says so."

**Show:** Overview (01) — live board with coin cards and pipeline status.

---

## 2. Architecture — 1:00

> "Three moving parts. A Python/FastAPI backend owns all data and computation:
> hourly ingestion from Reddit and StockTwits plus Binance 1-hour candles,
> local FinBERT sentiment scoring, and a daily analysis job. Everything lands
> in PostgreSQL — eight tables, with research results stored append-only so
> there's a complete, auditable history. The API exposes ten read-only
> endpoints, so the frontend can never trigger computation and the HTTP layer
> stays fast — p95 under 40 ms."

**Show:** architecture diagram from `docs/architecture.md` (or `README.md`).

---

## 3. Dashboard — 1:15

> "The frontend is a dark-first Next.js 15 app with nine pages, all wired to
> the read-only API. This is the Overview — coin price, latest signal
> summary, alert count, and pipeline freshness at a glance."

**Show:** Overview → Settings (light/dark toggle) quickly; Settings → API status.

---

## 4. Coin Analysis — 1:00

> "Each coin has a research page. The overlay chart aligns hourly social
> sentiment with price. The signal cards report the best lag — positive means
> sentiment leads price, negative means it reacted — plus correlation,
> Granger causality, and out-of-sample walk-forward scores. Nothing is
> hard-coded; every number came from today's scheduled analysis run."

**Show:** `/coin/BTC` — overlay chart, signal card, openness of null result.

## 5. System Health — 0:45

> "Because it's self-hosted, it has to watch itself. Every hour twelve
> components are checked — sources, freshness, disk, directories — plus
> pipeline growth and data quality. Alerts are deduplicated: a persistent
> problem triggers once, not every hour."

**Show:** System → Health (12 rows), Metrics (delta chart), Alerts.

---

## 6. Reports — 0:45

> "Every day the analysis exports a per-coin report in Markdown, CSV, and
> JSON. This page previews it and exports one click. The report is generated
> deterministically — no LLM — so the wording is reproducible."

**Show:** Reports → preview dialog → JSON export.

---

## 7. Deployment — 0:45

> "Running it is one machine + a scheduler:
>   · `pip install -r requirements.txt` → `copy .env.example .env` → `python -m app.db.init_db`
>   · `uvicorn app.api.main:app --host 127.0.0.1 --port 8000`
>   · `npm ci && npm run build && npm start` on the dashboard.
> Five scheduled tasks (hourly ingestion/scoring/health, daily analysis,
> weekly cleanup) plus a daily `pg_dump`. Deployment guide is in
> `docs/deployment.md`."

**Show:** terminal or `docs/deployment.md` sections 2–3.

---

## 8. Future Roadmap — 0:30

> "V2 brings a second asset class — forex. V3 adds more social sources and
> near-real-time ingestion. V4 turns the confirmed signals into a backtested
> signal engine. The architecture is ready for each — the append-only research
> history is the foundation for all of it."

**Close:** repo link in comments; invite questions. Thank the viewer.

---

## Fallbacks / QA

- **Live data missing?** Say the pipeline needs ≥ 50 aligned hours per coin
  before analysis reports — today you'd show `insufficient_data` states as
  "what the system does when it can't fake an answer."
- **Screens up as fallback** to every live page.
- **Time budget:** if asked questions, defer with "I'll get to that in the
  architecture section" — stay within 7 minutes.