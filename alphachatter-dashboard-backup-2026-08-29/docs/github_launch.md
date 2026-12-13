# AlphaChatter V1 — GitHub Launch Kit

Date: 2026-08-05 · Status: ready for public release

Everything you need to prepare the GitHub repository for public launch. The
launch assets live in `alphachatter-dashboard/docs/` (dashboard docs folder)
and `alphachatter/docs/` (backend docs folder) — when publishing, these become
`docs/` in your repo. Recommended layout at the bottom (§6).

---

## 1. Repository Description

**Short (one line):**
> Self-hosted crypto sentiment research platform: hourly Reddit + StockTwits
> ingestion, local FinBERT scoring, statistically rigorous lag/lead analysis,
> and a dark-first Next.js dashboard.

**Medium (two lines):**
> AlphaChatter V1 — a self-hosted research platform that tests whether crypto
> social sentiment (Reddit, StockTwits) leads or lags price. Python/FastAPI +
> PostgreSQL pipeline with Benjamini-Hochberg-corrected cross-correlation,
> Granger causality, and walk-forward validation; Next.js 15 dashboard.

**Long (for About / community):**
> AlphaChatter answers one question with real data: does crypto social
> sentiment predict price — or just react to it? Every hour it ingests
> Reddit and StockTwits posts plus Binance candles for BTC, ETH, SOL, XRP,
> DOGE; scores sentiment locally with FinBERT (zero API cost); and runs a
> daily, statistically honest analysis over 49 lags (−24 h…+24 h) with
> multiple-comparison correction and out-of-sample replication. Results —
> including null results — are stored append-only and served through a
> read-only FastAPI to a production Next.js dashboard. Self-monitoring is
> built in: 12 health checks, growth metrics, data-quality reports, and a
> deduplicated alert engine.

---

## 2. Topics / Tags

```
alphachatter      crypto            sentiment-analysis
crypto-analysis   reddit            stocktwits
finbert           nlp               fastapi
nextjs            postgresql        python
quantitative-finance  data-pipeline  self-hosted
binance           machine-learning
```

Suggested GitHub topic order (most relevant first):
`crypto`, `sentiment-analysis`, `finbert`, `fastapi`, `nextjs`,
`postgresql`, `data-pipeline`, `python`, `self-hosted`, `machine-learning`.

---

## 3. Social Preview

**GitHub social preview image (meta):**
- 1280 × 640 px PNG (`/public/github-social-preview.png` or repo root
  `social-preview.png`), dark background `#0B0F19`, white/cyan text.
- Text: **AlphaChatter** (large, bold) · subtitle "Does social sentiment lead
  or lag crypto price?" · small footer "FastAPI · Next.js · PostgreSQL ·
  FinBERT".
- Reuse `screenshots/01-overview.png` as the right-side visual or crop
  `02-coin-btc.png`.

**Pinned post / social copy (Twitter/X or LinkedIn teaser):**
> AlphaChatter V1 is live. Hourly Reddit + StockTwits ingestion, local
> FinBERT scoring, 49-lag analysis with Benjamini-Hochberg correction and
> walk-forward validation — no black boxes, no fake answers. Built with
> FastAPI, PostgreSQL, Next.js 15. Full thread below 👇

---

## 4. Repository Highlights

Use GitHub **Highlights** (repos → About → Edit → Highlight sections):

| Section | Source |
|---|---|
| **Readme** | `README.md` (already written — master README) |
| **Website** | (optional) link to deployed dashboard URL once hosted |
| **Topics** | §2 list |
| **Pinned features** | see §5 |

---

## 5. Pinned Features

GitHub allows pinning up to 6 sections in the README; the README already
implements them via headings. Recommended pinned list (for the repo
"About → Pinned features" or as README anchors):

1. **Architecture** — system diagram + component layout (`README.md` §Architecture, `docs/architecture.md`)
2. **Live Dashboard** — 9 production pages (`screenshots/*.png`)
3. **Research Methodology** — lags, BH correction, Granger, walk-forward (`docs/architecture.md` §6, `alphachatter/docs/analysis_pipeline.md`)
4. **Performance** — 0.7–2.5 ms DB, 122 ms/text FinBERT, p95 ≤ 40 ms API (`alphachatter/reports/performance.md`)
5. **Self-Monitoring** — health checks, metrics, alerts, data quality (`docs/architecture.md` §7)
6. **Release Notes** — `RELEASE_NOTES_v1.0.md`

---

## 6. Recommended Screenshots

All 9 exist in `alphachatter-dashboard/screenshots/`. Use in README gallery
and GitHub release assets:

| File | Page | Suggested use |
|---|---|---|
| `01-overview.png` | Overview | **Primary** — hero / social preview crop |
| `02-coin-btc.png` | Coin research | Showcase chart + signal cards |
| `03-analysis.png` | Analysis history | Methodology story |
| `04-reports.png` | Reports + export | Feature highlight |
| `05-health.png` | System health | Ops story |
| `06-metrics.png` | Pipeline metrics | Engineering depth |
| `07-alerts.png` | Alerts | Self-monitoring story |
| `08-dataquality.png` | Data quality | Honesty story |
| `09-settings.png` | Settings | UI polish |

---

## 7. Suggested Repository Structure (monorepo)

```
AlphaChatter/
├── alphachatter/                    # backend (Python/FastAPI)
│   ├── app/                         # api, analysis, db, ingestion,
│   │                                # monitoring, sentiment, config
│   ├── scripts/                     # pipeline entrypoints + .ps1 wrappers
│   ├── docs/                        # analysis_pipeline, operations, v1_dashboard, archive/
│   ├── reports/                     # generated reports (gitignored)
│   ├── logs/ · backups/ · data/     # runtime (gitignored)
│   ├── .env.example  ·  .gitignore  ·  README.md  ·  requirements.txt
│   └── task_*.xml                   # Windows Task Scheduler definitions
├── alphachatter-dashboard/          # frontend (Next.js 15)
│   ├── app/ · components/ · lib/    # 9 pages, 29 components, API client
│   ├── docs/                        # architecture, deployment, portfolio,
│   │                                # github_launch, linkedin_launch, demo_script,
│   │                                # resume_project, case_study, project_stats,
│   │                                # release_checklist
│   ├── screenshots/                 # 9 launch screenshots
│   ├── .env.local.example  ·  README.md
│   ├── RELEASE_NOTES_v1.0.md  ·  CHANGELOG.md  ·  LAUNCH_REPORT.md
└── LICENSE
```

> Note: to publish as a monorepo, `git init` at the `AlphaChatter/` root (or
> keep both sub-repos and link them). Both READMEs already use cross-links
> (`../alphachatter-dashboard/...`, `alphachatter/...`) that resolve in this
> layout. Alternatively publish two repos and adjust those links.

---

## 8. Pre-Push Checklist

- [ ] `git check-ignore .env` on the backend — `.env` must never be pushed
- [ ] Backend folder initialized as a git repo (currently no `.git`)
- [ ] Dashboard working tree committed (12 modified + ~25 untracked files
      pending, incl. all app code)
- [ ] README links resolve in final repo layout (§6 of README, §7 above)
- [ ] LICENSE chosen (current README: Proprietary © 2026 Kalaiselvan; swap
      for MIT/Apache-2.0 if preferred)
- [ ] Social preview image added to repo root
- [ ] Release tag `v1.0.0` created; release body = `RELEASE_NOTES_v1.0.md`
- [ ] Screenshots attached to the GitHub release
