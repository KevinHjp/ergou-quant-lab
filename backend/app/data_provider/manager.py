"""Central DataFetcherManager with priority failover, SQLite persistent daily-bar cache & live quote sync."""

from __future__ import annotations

import logging
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime
from typing import Any

from ..database import get_conn
from .base import BaseMarketFetcher, RealDailyBar, RealQuote
from .eastmoney_fetcher import EastmoneyMarketFetcher
from .pro_adapters import detect_optional_pro_providers
from .tencent_fetcher import TencentMarketFetcher

logger = logging.getLogger(__name__)


class DataFetcherManager:
    """Manages real market quotes & historical daily bars with multi-source failover and SQLite caching."""

    def __init__(self) -> None:
        self.fetchers: list[BaseMarketFetcher] = sorted(
            [TencentMarketFetcher(), EastmoneyMarketFetcher()],
            key=lambda f: f.priority,
        )
        self._quote_mem_cache: dict[str, RealQuote] = {}
        self._quote_cache_ts: float = 0.0
        self._quote_ttl_sec: float = 20.0
        self.last_sync_at: str = ""
        self.last_sync_source: str = "腾讯财经实时"

    def ensure_tables(self) -> None:
        with get_conn() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS daily_bars (
                    symbol TEXT NOT NULL,
                    bar_date TEXT NOT NULL,
                    open REAL NOT NULL,
                    high REAL NOT NULL,
                    low REAL NOT NULL,
                    close REAL NOT NULL,
                    volume REAL NOT NULL,
                    source TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (symbol, bar_date)
                );
                CREATE INDEX IF NOT EXISTS idx_daily_bars_sym_date ON daily_bars(symbol, bar_date);
                """
            )

    def get_live_quotes(self, symbols: list[str], force: bool = False) -> dict[str, RealQuote]:
        now = time.time()
        missing = [s for s in symbols if s not in self._quote_mem_cache]
        if not force and not missing and (now - self._quote_cache_ts) < self._quote_ttl_sec:
            return {s: self._quote_mem_cache[s] for s in symbols if s in self._quote_mem_cache}

        target = symbols if (force or (now - self._quote_cache_ts) >= self._quote_ttl_sec) else missing
        fetched: dict[str, RealQuote] = {}
        for fetcher in self.fetchers:
            if not fetcher.is_available():
                continue
            try:
                res = fetcher.fetch_quotes(target)
                if res:
                    fetched.update(res)
                    self.last_sync_source = fetcher.description.split("（")[0]
                    break
            except Exception as exc:
                logger.warning("Quote fetcher %s failed: %s", fetcher.name, exc)

        if fetched:
            self._quote_mem_cache.update(fetched)
            self._quote_cache_ts = now
            self.last_sync_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            self._mark_positions_to_market(fetched)

        return {s: self._quote_mem_cache[s] for s in symbols if s in self._quote_mem_cache}

    def _mark_positions_to_market(self, quotes: dict[str, RealQuote]) -> None:
        """Keep SQLite paper-trading positions marked to REAL live market prices."""
        try:
            with get_conn() as conn:
                for sym, q in quotes.items():
                    if q.price > 0:
                        conn.execute(
                            "UPDATE positions SET last_price = ?, prev_close = ? WHERE symbol = ?",
                            (q.price, q.prev_close if q.prev_close > 0 else q.price, sym),
                        )
        except Exception as exc:
            logger.debug("Mark-to-market skipped: %s", exc)

    def get_daily_bars(self, symbol: str, days: int = 360, force_refresh: bool = False) -> tuple[list[RealDailyBar], str]:
        """Return real daily OHLCV bars from SQLite cache or fetch live with failover and cache."""
        self.ensure_tables()
        sym = symbol.strip().upper()
        today_str = datetime.now().strftime("%Y-%m-%d")

        if not force_refresh:
            cached, source, last_upd = self._load_bars_from_db(sym, days)
            if len(cached) >= min(days, 220) and last_upd.startswith(today_str):
                return cached, f"{source} (本地SQLite缓存)"

        # Fetch live with multi-source failover
        for fetcher in self.fetchers:
            if not fetcher.is_available():
                continue
            try:
                bars = fetcher.fetch_daily_bars(sym, days=days)
                if bars and len(bars) >= 20:
                    src_label = "腾讯财经前复权日线" if fetcher.name == "tencent" else "东方财富前复权日线"
                    self._save_bars_to_db(sym, bars, src_label)
                    self.last_sync_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                    return bars[-days:], src_label
            except Exception as exc:
                logger.warning("Daily bars fetcher %s failed for %s: %s", fetcher.name, sym, exc)

        # Fallback to whatever is already in SQLite cache (even if older)
        cached, source, _ = self._load_bars_from_db(sym, days)
        if cached:
            return cached, f"{source} (离线缓存)"
        return [], "无网络缓存"

    def _load_bars_from_db(self, symbol: str, limit: int) -> tuple[list[RealDailyBar], str, str]:
        with get_conn() as conn:
            rows = conn.execute(
                """
                SELECT bar_date, open, high, low, close, volume, source, updated_at
                FROM daily_bars
                WHERE symbol = ?
                ORDER BY bar_date DESC
                LIMIT ?
                """,
                (symbol, limit),
            ).fetchall()
        if not rows:
            return [], "", ""
        rows = list(reversed(rows))
        bars = [
            RealDailyBar(
                date=r["bar_date"],
                open=r["open"],
                high=r["high"],
                low=r["low"],
                close=r["close"],
                volume=r["volume"],
            )
            for r in rows
        ]
        return bars, rows[-1]["source"], rows[-1]["updated_at"]

    def _save_bars_to_db(self, symbol: str, bars: list[RealDailyBar], source: str) -> None:
        now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        with get_conn() as conn:
            conn.executemany(
                """
                INSERT INTO daily_bars (symbol, bar_date, open, high, low, close, volume, source, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(symbol, bar_date) DO UPDATE SET
                    open=excluded.open, high=excluded.high, low=excluded.low,
                    close=excluded.close, volume=excluded.volume,
                    source=excluded.source, updated_at=excluded.updated_at
                """,
                [(symbol, b.date, b.open, b.high, b.low, b.close, b.volume, source, now) for b in bars],
            )

    def sync_universe_bars(self, symbols: list[str], days: int = 320, force_refresh: bool = False) -> dict[str, Any]:
        """Concurrently sync real daily OHLCV bars & live quotes for the full universe into SQLite."""
        self.ensure_tables()
        t0 = time.time()
        quotes = self.get_live_quotes(symbols, force=True)

        synced = 0
        total_bars = 0
        failed: list[str] = []

        with ThreadPoolExecutor(max_workers=8) as pool:
            futs = {pool.submit(self.get_daily_bars, sym, days, force_refresh): sym for sym in symbols}
            for fut in as_completed(futs):
                sym = futs[fut]
                try:
                    bars, _ = fut.result()
                    if bars:
                        synced += 1
                        total_bars += len(bars)
                    else:
                        failed.append(sym)
                except Exception:
                    failed.append(sym)

        elapsed = round(time.time() - t0, 2)
        return {
            "synced_symbols": synced,
            "total_symbols": len(symbols),
            "live_quotes_count": len(quotes),
            "total_bars_loaded": total_bars,
            "failed_symbols": failed,
            "elapsed_sec": elapsed,
            "synced_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "source": "腾讯财经 / 东方财富真实前复权日线 + SQLite 本地库",
        }

    def get_intraday(self, symbol: str) -> dict[str, Any] | None:
        for fetcher in self.fetchers:
            try:
                res = fetcher.fetch_intraday(symbol)
                if res:
                    return res
            except Exception:
                continue
        return None

    def get_cache_stats(self) -> dict[str, Any]:
        self.ensure_tables()
        with get_conn() as conn:
            row = conn.execute(
                "SELECT COUNT(*) AS bars, COUNT(DISTINCT symbol) AS syms, MIN(bar_date) AS min_d, MAX(bar_date) AS max_d FROM daily_bars"
            ).fetchone()
        return {
            "cached_bars": row["bars"] or 0,
            "cached_symbols": row["syms"] or 0,
            "date_from": row["min_d"] or "-",
            "date_to": row["max_d"] or "-",
            "last_sync_at": self.last_sync_at or "尚未触发全量同步",
            "active_source": self.last_sync_source,
            "providers": detect_optional_pro_providers(),
        }


data_manager = DataFetcherManager()
