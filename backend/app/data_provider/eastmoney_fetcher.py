"""Priority-2 Failover Real Market Data Fetcher: Eastmoney Push2 API (A-Share / HK / US)."""

from __future__ import annotations

import httpx

from .base import BaseMarketFetcher, RealDailyBar, RealQuote


def _to_em_secid(symbol: str) -> str | None:
    s = symbol.strip().upper()
    if s == "000001.SH":
        return "1.000001"
    if s == "000300.SH":
        return "1.000300"
    if s == "399001.SZ":
        return "0.399001"
    if s == "399006.SZ":
        return "0.399006"
    if s.endswith(".SH"):
        return f"1.{s[:-3]}"
    if s.endswith(".SZ"):
        return f"0.{s[:-3]}"
    if s.endswith(".HK"):
        return f"116.{s[:-3].zfill(5)}"
    if s.endswith(".US"):
        return f"105.{s[:-3]}"
    return None


class EastmoneyMarketFetcher(BaseMarketFetcher):
    name = "eastmoney"
    priority = 2
    description = "东方财富公开前复权历史日线备用源（A股/港股/美股自动容灾切换）"

    def __init__(self) -> None:
        self._client = httpx.Client(
            trust_env=False,
            timeout=10.0,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"},
        )

    def is_available(self) -> bool:
        return True

    def fetch_quotes(self, symbols: list[str]) -> dict[str, RealQuote]:
        # Used primarily as K-line failover when Tencent is unavailable
        return {}

    def fetch_daily_bars(self, symbol: str, days: int = 360) -> list[RealDailyBar]:
        secid = _to_em_secid(symbol)
        if not secid:
            return []
        url = (
            "https://push2his.eastmoney.com/api/qt/stock/kline/get"
            f"?secid={secid}&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56"
            f"&klt=101&fqt=1&lmt={days}&end=20500101"
        )
        resp = self._client.get(url)
        resp.raise_for_status()
        data = resp.json().get("data") or {}
        klines = data.get("klines") or []
        bars: list[RealDailyBar] = []
        for row in klines:
            parts = str(row).split(",")
            if len(parts) < 6:
                continue
            bars.append(
                RealDailyBar(
                    date=parts[0],
                    open=round(float(parts[1]), 2),
                    close=round(float(parts[2]), 2),
                    high=round(float(parts[3]), 2),
                    low=round(float(parts[4]), 2),
                    volume=float(parts[5]),
                )
            )
        return bars
