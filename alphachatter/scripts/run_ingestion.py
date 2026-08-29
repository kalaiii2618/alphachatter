"""Run one full ingestion cycle: Reddit + StockTwits + CoinGecko prices.

Intended to be scheduled hourly (cron or an n8n workflow).

Usage:
    python scripts/run_ingestion.py
"""

import sys
from pathlib import Path

# Allow running as a plain script from the scripts/ dir.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.ingestion.coingecko_price import fetch_and_store_prices
from app.ingestion.hn_scraper import scrape_hn
from app.ingestion.reddit_scraper import scrape_reddit
from app.ingestion.stocktwits_scraper import scrape_stocktwits


def main():
    print("Fetching Reddit posts...")
    try:
        reddit_count = scrape_reddit()
        print(f"  -> {reddit_count} new posts")
    except Exception as exc:
        print(f"  -> Reddit FAILED: {type(exc).__name__}: {exc}")

    print("Fetching StockTwits posts...")
    try:
        stocktwits_count = scrape_stocktwits()
        print(f"  -> {stocktwits_count} new posts")
    except Exception as exc:
        print(f"  -> StockTwits FAILED: {type(exc).__name__}: {exc}")

    print("Fetching Hacker News posts...")
    try:
        hn_count = scrape_hn()
        print(f"  -> {hn_count} new posts")
    except Exception as exc:
        print(f"  -> Hacker News FAILED: {type(exc).__name__}: {exc}")

    print("Fetching CoinGecko price candles...")
    try:
        price_count = fetch_and_store_prices()
        print(f"  -> {price_count} new candles")
    except Exception as exc:
        print(f"  -> CoinGecko FAILED: {type(exc).__name__}: {exc}")

    print("Ingestion cycle complete.")


if __name__ == "__main__":
    main()