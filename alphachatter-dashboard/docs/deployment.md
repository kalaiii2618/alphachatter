# AlphaChatter V1 — Deployment Guide

Date: 2026-08-05 · Applies to: AlphaChatter V1.0 (backend `alphachatter/`,
dashboard `alphachatter-dashboard/`).

Reference deployment (this project's production state): **single Windows
machine**, PostgreSQL 18.4 local, uvicorn on `127.0.0.1:8000`, Next.js
standalone server on `localhost:3000`, Windows Task Scheduler for the
pipeline. The guide covers this reference deployment plus notes for moving to
Linux containers / cloud hosting later.

---

## 1. Deployment Topology

```
Internet / LAN
      │
      ▼
Next.js Dashboard (:3000, next start)
      │  fetch (NEXT_PUBLIC_API_URL)
      ▼
FastAPI (:8000, 127.0.0.1 only — not exposed publicly)
      │
      ▼
PostgreSQL (:5432, crypto_sentiment)

Scheduler: Windows Task Scheduler → scripts/*.ps1 → python scripts/*.py
```

Security posture: the API binds to loopback only; the dashboard is the only
public entry point. No credentials are embedded in the frontend.

---

## 2. Backend Deployment

### Prerequisites
- Windows 10/11 (or Linux for the container path), Python 3.12, PostgreSQL 18+

### Steps (fresh machine)

```powershell
# 1. Get the code
git clone <repo-url> alphachatter   # backend folder
git clone <repo-url> dashboard      # dashboard folder (or monorepo layout)

# 2. Python environment
cd alphachatter
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt

# 3. Configuration
copy .env.example .env              # fill REDDIT_CLIENT_ID/SECRET + DATABASE_URL
#   DATABASE_URL=postgresql+psycopg2://postgres:CHANGE_ME@localhost:5432/crypto_sentiment

# 4. Database
createdb -U postgres crypto_sentiment
python -m app.db.init_db

# 5. First data (optional but recommended before scheduling)
python scripts/run_ingestion.py
python -m app.sentiment.finbert_scorer
python -m app.analysis.aggregate

# 6. API service
venv\Scripts\python.exe -m uvicorn app.api.main:app --host 127.0.0.1 --port 8000
```

For a persistent service, register uvicorn as a Windows service or a Task
Scheduler "at startup" task running the uvicorn command above.

### Scheduler registration (idempotent)

```powershell
schtasks /Create /TN "AlphaChatter\HourlyIngestion" /XML task_hourly_ingestion.xml /F
schtasks /Create /TN "AlphaChatter\HourlyScoring"   /XML task_hourly_scoring.xml   /F
schtasks /Create /TN "AlphaChatter\DailyAnalysis"   /XML task_daily_analysis.xml   /F
schtasks /Create /TN "AlphaChatter\HealthCheck"     /XML task_health_check.xml     /F
schtasks /Create /TN "AlphaChatter\Cleanup"         /XML task_cleanup.xml          /F
```

Verify: `schtasks /query /tn AlphaChatter\` (all five tasks, last-run success).

> The `.ps1` wrappers pin the working directory to `D:\AlphaChatter\alphachatter`
> (`Set-Location`). If the project moves, update the path in each wrapper.

---

## 3. Frontend Deployment

### Steps

```powershell
cd alphachatter-dashboard
npm ci                    # deterministic install from package-lock.json

copy .env.local.example .env.local
#   NEXT_PUBLIC_API_URL=http://<api-host>:8000   (unset => http://localhost:8000)

npm run build             # production build (Turbopack) — typechecks + lints
npm start                 # http://localhost:3000
```

For a background service use `npm start -- -p 3000` under a service manager
(NSSM on Windows, `systemd` on Linux, PM2 anywhere).

### Notes
- `NEXT_PUBLIC_*` values are inlined at build time — rebuild after changing the
  API URL.
- The dashboard proxies data from the backend over CORS (backend allows
  `http://localhost:3000`). For a different origin, add it to
  `app/api/main.py` `CORSMiddleware.allow_origins`.
- Reverse proxy (optional): put nginx/Caddy in front of :3000 for TLS.
- Vercel deployment works for the dashboard if the backend is reachable:
  set `NEXT_PUBLIC_API_URL` in the Vercel project env and redeploy.

---

## 4. Environment Variables

### Backend — `alphachatter/.env` (see `.env.example`)
| Variable | Required | Notes |
|---|---|---|
| `REDDIT_CLIENT_ID` / `REDDIT_CLIENT_SECRET` | yes | Reddit script app |
| `DATABASE_URL` | yes | `postgresql+psycopg2://user:pass@host:5432/crypto_sentiment` |
| `TRACKED_COINS` | no | default `BTC,ETH,SOL,XRP,DOGE` |
| `BINANCE_BASE_URL` / `STOCKTWITS_BASE_URL` | no | defaults point at production APIs |

### Frontend — `alphachatter-dashboard/.env.local` (see `.env.local.example`)
| Variable | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | no | defaults to `http://localhost:8000` |

**Never commit** `.env` / `.env.local`. Both `.gitignore` files already exclude
them; `.env.example` / `.env.local.example` are the only tracked templates.

---

## 5. Production Checklist

- [ ] `.env` created with real credentials; `.env` not in git (`git check-ignore .env`)
- [ ] PostgreSQL service running and `python -m app.db.init_db` succeeded
- [ ] `pip install -r requirements.txt` completed in the venv
- [ ] API boots: `curl http://localhost:8000/coins` returns JSON
- [ ] `npm ci && npm run build && npm start` — dashboard reachable on :3000
- [ ] All 5 scheduled tasks registered and each ran at least once
- [ ] First `run_analysis.py ALL` shows expected `insufficient_data` states (normal until 50 samples/coin)
- [ ] `GET /system/health` → all components PASS (Analysis may stay ERROR until first run)
- [ ] Backup task configured (see §6)
- [ ] Firewall: :8000 not exposed externally; :3000 reachable for intended users
- [ ] Backend folder initialized as a git repo (see §8)

---

## 6. Health Checks

- **API:** `curl http://localhost:8000/system/health` — expect `latest_run` and
  12 component rows; all PASS in steady state.
- **Dashboard:** `curl http://localhost:3000/` — 200; top-nav shows
  "API Online".
- **Scheduler:** `schtasks /query /tn AlphaChatter\` — last result `0x0`
  (success) for each task.
- **Freshness:** hourly alerts `stale_ingestion/scoring/aggregation` =
  investigate; `stale_analysis` = daily run missing.
- **Data quality:** `GET /system/data-quality` — no ERROR rows per coin.

Alerts surface in the dashboard (System → Alerts). Resolution playbooks:
`alphachatter/docs/operations.md`.

---

## 7. Backup & Recovery

### Database (the durable record)
```powershell
# daily (schedule with Task Scheduler):
pg_dump -U postgres -Fc crypto_sentiment -f backups\crypto_YYYY-MM-DD.dump

# restore:
pg_restore --no-owner -d crypto_sentiment backups\crypto_YYYY-MM-DD.dump
```
Keep 30 days of dumps. Verified restore drill: 2026-08-05 (all 7 tables,
identical row counts).

### Files
- `reports/` + `logs/` are regenerated; optional weekly zip to `backups/files_YYYY-MM-DD.zip`.
- `.env` — keep one copy outside the repo (password manager).

### Recovery quick list
| Situation | Action |
|---|---|
| Stalled pipeline | Run the failing `*_hourly.ps1` manually; check today's log |
| Missing analysis | `python scripts/run_analysis.py ALL` |
| Open alerts stuck | `UPDATE system_alerts SET is_open = FALSE WHERE is_open = TRUE;` |
| DB corruption | Restore latest dump, then re-run init_db |
| Clock skew | `w32tm /resync`; correct future-dated rows |

---

## 8. Monitoring

Monitoring is built in: health checks, growth metrics, alerts, and data
quality are stored every hour and served by the read-only API — no external
monitoring service required.

| Endpoint | Use |
|---|---|
| `GET /system/health` | component PASS/WARNING/ERROR + history |
| `GET /system/metrics` | table growth snapshots + delta |
| `GET /system/alerts` | open incidents first |
| `GET /system/data-quality` | per-coin integrity report |

Optional external monitoring: poll `/system/health` from Uptime Kuma / Grafana
probes, or add notifications to `check_alerts.py` in a future release.

---

## 9. Container / Cloud Notes (future)

- **Backend:** Docker image `python:3.12-slim` + `uvicorn`; Postgres as a
  managed service; schedule stages with cron inside the image or a job runner.
  Bind the API to `0.0.0.0` behind a reverse proxy only in that topology.
- **Dashboard:** `node:20` build stage → `next start`; set
  `NEXT_PUBLIC_API_URL` at build time; serve via Vercel or any Node host.
- **Secrets:** never bake `.env` into images — use platform env vars or a
  secret manager.
