"""Fetch hourly OHLCV candles from the Binance public REST API.

No API key required. One 1h candle per coin per hour, stored in
price_candles. Deduplicated on (coin, open_time) via the existing unique
constraint so re-runs are idempotent.

Interface (used by scripts/run_ingestion.py):
    fetch_and_store_prices() -> int   (number of NEW candles stored)
"""

from datetime import datetime, timezone

import requests

from app.config import get_settings
from app.db.models import PriceCandle
from app.db.session import get_session


def _symbol_for(coin: str) -> str:
    return f"{coin}USDT"


def _fetch_klines(settings, symbol: str, limit: int = 50) -> list[dict]:
    url = f"{settings.binance_base_url}/api/v3/klines"
    resp = requests.get(
        url,
        params={"symbol": symbol, "interval": "1h", "limit": limit},
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json()


def fetch_and_store_prices() -> int:
    settings = get_settings()
    session = get_session()
    new_candles = 0
    try:
        for coin in settings.coin_list:
            symbol = _symbol_for(coin)
            try:
                candles = _fetch_klines(settings, symbol)
            except Exception as exc:
                print(f"  -> {symbol} fetch failed: {type(exc).__name__}: {exc}")
                continue

            existing = {
                row.open_time for row in session.query(PriceCandle).filter_by(coin=coin).all()
            }

            for row in candles:
                open_time = datetime.fromtimestamp(row[0] / 1000, tz=timezone.utc)
                if open_time in existing:
                    continue
                session.add(
                    PriceCandle(
                        coin=coin,
                        open_time=open_time,
                        open=float(row[1]),
                        high=float(row[2]),
                        low=float(row[3]),
                        close=float(row[4]),
                        volume=float(row[5]),
                    )
                )
                existing.add(open_time)
                new_candles += 1
        session.commit()
    finally:
        session.close()
    return new_candles


if __name__ == "__main__":
    print(f"{fetch_and_store_prices()} new candles")