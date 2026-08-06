"""Centralized configuration, loaded from environment variables / .env."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Reddit
    reddit_client_id: str = ""
    reddit_client_secret: str = ""
    reddit_user_agent: str = "AlphaChatter/0.1 (crypto sentiment research)"

    # Database
    database_url: str = "postgresql+psycopg2://postgres:postgres@localhost:5432/crypto_sentiment"

    # Coins tracked, e.g. "BTC,ETH,SOL,XRP,DOGE"
    tracked_coins: str = "BTC,ETH,SOL,XRP,DOGE"

    # Binance
    binance_base_url: str = "https://api.binance.com"

    # StockTwits
    stocktwits_base_url: str = "https://api.stocktwits.com/api/2"

    @property
    def coin_list(self) -> list[str]:
        return [c.strip().upper() for c in self.tracked_coins.split(",") if c.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()