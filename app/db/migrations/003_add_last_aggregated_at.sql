-- 003_add_last_aggregated_at.sql
-- Track when aggregation last ran, so the health check can distinguish
-- "aggregate ran but nothing new" from "aggregate didn't run".

ALTER TABLE hourly_sentiment
    ADD COLUMN IF NOT EXISTS last_aggregated_at TIMESTAMPTZ;
