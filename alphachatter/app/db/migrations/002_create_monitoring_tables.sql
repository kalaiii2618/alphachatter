-- 002_create_monitoring_tables.sql
-- AlphaChatter V1 monitoring layer.
--
-- Append-only stores for self-monitoring:
--   system_health    - one row per component per health-check run
--   pipeline_metrics - row-count snapshot per run (growth tracking)
--   system_alerts    - generated alerts, deduped while a condition persists
--
-- Applied automatically by `python -m app.db.init_db`
-- (Base.metadata.create_all), so this file is the canonical schema
-- reference / manual fallback for other environments.

CREATE TABLE IF NOT EXISTS system_health (
    id          SERIAL PRIMARY KEY,
    checked_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    component   VARCHAR(64) NOT NULL,
    status      VARCHAR(16) NOT NULL,            -- PASS | WARNING | ERROR
    message     TEXT        NOT NULL,
    duration_ms DOUBLE PRECISION NOT NULL
);

CREATE INDEX IF NOT EXISTS ix_system_health_checked_at
    ON system_health (checked_at DESC);

CREATE TABLE IF NOT EXISTS pipeline_metrics (
    id                 SERIAL PRIMARY KEY,
    recorded_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    raw_posts          INTEGER NOT NULL,
    price_candles      INTEGER NOT NULL,
    sentiment_scores   INTEGER NOT NULL,
    hourly_sentiment   INTEGER NOT NULL,
    analysis_results   INTEGER NOT NULL,
    rows_added         INTEGER NOT NULL,
    runtime_ms         DOUBLE PRECISION NOT NULL
);

CREATE INDEX IF NOT EXISTS ix_pipeline_metrics_recorded_at
    ON pipeline_metrics (recorded_at DESC);

CREATE TABLE IF NOT EXISTS system_alerts (
    id          SERIAL PRIMARY KEY,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    alert_type  VARCHAR(64) NOT NULL,
    severity    VARCHAR(16) NOT NULL,            -- critical | warning
    message     TEXT        NOT NULL,
    is_open     BOOLEAN     NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS ix_system_alerts_created_at
    ON system_alerts (created_at DESC);
