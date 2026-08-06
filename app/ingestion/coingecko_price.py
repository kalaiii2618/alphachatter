"""Fetch hourly OHLC candles from the CoinGecko public REST API.

No API key required. CoinGecko's /coins/{id}/ohlc endpoint returns
30-minute buckets for days=1 (verified live: bucket spacing is
1,800,000 ms). Adjacent buckets are merged into hourly candles before
storage so they match the existing hourly PriceCandle model.

CoinGecko's OHLC response has no volume field, so volume is stored as
0.0 rather than fabricating a number; nothing downstream reads it.

Rate limit note (verified 2026-08-06): the keyless public tier is far
stricter than the documented 100 req/min - a burst of 5 calls triggers
HTTP 429. A 429 is retried once after Retry-After (default 30s).

Coin -> CoinGecko ids verified against
https://api.coingecko.com/api/v3/coins/list (2026-08-06).

Interface (used by scripts/run_ingestion.py):
    fetch_and_store_prices() -> int   (number of NEW candles stored)
"""

import time
from datetime import datetime, timezone

import requests

from app.config import get_settings
from app.db.models import PriceCandle
from app.db.session import get_session

# Verified against /coins/list on 2026-08-06. CoinGecko's ohlc id is the
# canonical slug, not the ticker.
COIN_IDS = {
    "BTC": "bitcoin",
    "ETH": "ethereum",
    "SOL": "solana",
    "XRP": "ripple",
    "DOGE": "dogecoin",
}

OHLC_URL = "https://api.coingecko.com/api/v3/coins/{coin_id}/ohlc"

# days=1 returns 30-min buckets (1.8e6 ms spacing); merge into hourly.
HALF_HOUR_MS = 1_800_000


def _fetch_ohlc(coin_id: str, days: int = 1) -> list[list[float]]:
    url = OHLC_URL.format(coin_id=coin_id)
    resp = requests.get(
        url,
        params={"vs_currency": "usd", "days": days},
        timeout=30,
    )
    if resp.status_code == 429:
        retry_after = int(resp.headers.get("Retry-After", "30") or 30)
        print(f"  -> {coin_id}: rate limited (429), retrying in {retry_after}s")
        time.sleep(retry_after)
        resp = requests.get(
            url,
            params={"vs_currency": "usd", "days": days},
            timeout=30,
        )
    resp.raise_for_status()
    return resp.json()


def _merge_half_hours(raw: list[list[float]]) -> list[tuple[datetime, float, float, float, float]]:
    """Merge CoinGecko 30-min buckets [[ts_ms, o, h, l, c], ...] into hours.

    Two buckets per UTC hour become one candle: open = first open,
    high = max high, low = min low, close = last close. An hour with a
    single bucket (e.g. the in-progress one) is kept as-is.
    """
    merged: list[list[object]] = []
    for bucket in raw:
        ts, open_, high, low, close = bucket
        dt = datetime.fromtimestamp(ts / 1000, tz=timezone.utc)
        hour_start = dt.replace(minute=0, second=0, microsecond=0)
        if merged and merged[-1][0] == hour_start:
            prev = merged[-1]
            merged[-1] = [
                hour_start,
                prev[1],
                max(float(prev[2]), float(high)),
                min(float(prev[3]), float(low)),
                float(close),
            ]
        else:
            merged.append(
                [hour_start, float(open_), float(high), float(low), float(close)]
            )
    return [tuple(row) for row in merged]  # type: ignore[return-value]


def fetch_and_store_prices() -> int:
    settings = get_settings()
    session = get_session()
    new_candles = 0
    try:
        for coin in settings.coin_list:
            coin_id = COIN_IDS.get(coin)
            if coin_id is None:
                print(f"  -> {coin}: no CoinGecko coin id mapped, skipping")
                continue
            try:
                raw = _fetch_ohlc(coin_id)
                candles = _merge_half_hours(raw)
            except Exception as exc:
                print(f"  -> {coin} ({coin_id}) fetch failed: {type(exc).__name__}: {exc}")
                continue

            existing = {
                row.open_time for row in session.query(PriceCandle).filter_by(coin=coin).all()
            }

            for open_time, open_, high, low, close in candles:
                if open_time in existing:
                    continue
                session.add(
                    PriceCandle(
                        coin=coin,
                        open_time=open_time,
                        open=open_,
                        high=high,
                        low=low,
                        close=close,
                        # CoinGecko OHLC has no volume; keep 0.0 rather than
                        # fabricate a value. Nothing downstream reads volume.
                        volume=0.0,
                    )
                )
                existing.add(open_time)
                new_candles += 1

            # Keyless tier throttles bursts (verified: 429 on 5 rapid
            # calls), so keep a gap between per-coin calls; 429s are
            # retried inside _fetch_ohlc.
            time.sleep(2.0)

        session.commit()
    finally:
        session.close()
    return new_candles


if __name__ == "__main__":
    print(f"{fetch_and_store_prices()} new candles")