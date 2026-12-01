"""Base interfaces and standardized types for multi-source real market data fetchers."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any


@dataclass
class RealQuote:
    symbol: str
    name: str
    price: float
    prev_close: float
    open: float
    high: float
    low: float
    change: float
    change_pct: float
    volume: float
    turnover: float
    pe_ttm: float | None = None
    pb: float | None = None
    market_cap_t: float | None = None  # in Trillion local currency
    bid1_price: float | None = None
    bid1_size: float | None = None
    ask1_price: float | None = None
    ask1_size: float | None = None
    quote_time: str = ""
    source: str = ""


@dataclass
class RealDailyBar:
    date: str
    open: float
    high: float
    low: float
    close: float
    volume: float


class BaseMarketFetcher(ABC):
    name: str = "base"
    priority: int = 100
    description: str = ""

    @abstractmethod
    def is_available(self) -> bool:
        """Return True if this fetcher can currently serve requests."""

    @abstractmethod
    def fetch_quotes(self, symbols: list[str]) -> dict[str, RealQuote]:
        """Fetch live/latest quotes for a batch of canonical symbols (e.g. AAPL.US, 600519.SH, 0700.HK)."""

    @abstractmethod
    def fetch_daily_bars(self, symbol: str, days: int = 360) -> list[RealDailyBar]:
        """Fetch forward-adjusted real daily OHLCV bars."""

    def fetch_intraday(self, symbol: str) -> dict[str, Any] | None:
        return None
