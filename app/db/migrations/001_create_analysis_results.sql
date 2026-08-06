-- 001_create_analysis_results.sql
-- AlphaChatter V1 analysis layer.
--
-- Append-only store for completed analysis runs. One row per coin per run.
-- Rows are never updated or deleted; /analysis/* API endpoints read this
-- table and never recompute analysis on request.
--
-- Applied automatically by `python -m app.db.init_db`
-- (Base.metadata.create_all), so this file is the canonical schema
-- reference / manual fallback for other environments.

CREATE TABLE IF NOT EXISTS analysis_results (
    id                 SERIAL PRIMARY KEY,
    coin               VARCHAR(16)  NOT NULL,
    generated_at       TIMESTAMPTZ  NOT NULL,
    sample_size        INTEGER      NOT NULL,
    best_lag           INTEGER,
    correlation        DOUBLE PRECISION,
    correlation_pvalue DOUBLE PRECISION,
    granger_pvalue     DOUBLE PRECISION,
    walk_forward_score DOUBLE PRECISION,
    signal_strength    VARCHAR(16)  NOT NULL,
    confidence         VARCHAR(16)  NOT NULL,
    summary            TEXT         NOT NULL,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_analysis_results_coin_generated
    ON analysis_results (coin, generated_at DESC);
