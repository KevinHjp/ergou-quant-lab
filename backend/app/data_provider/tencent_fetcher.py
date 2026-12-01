"""Priority-1 Real Market Data Fetcher: Tencent Finance (A-Share, US NASDAQ/NYSE, HK, Major Indices)."""

from __future__ import annotations

import logging
from typing import Any

import httpx

from .base import BaseMarketFetcher, RealDailyBar, RealQuote

logger = logging.getLogger(__name__)

# Explicit NYSE vs NASDAQ mapping for US symbols (Tencent uses .OQ for NASDAQ, .N for NYSE)
NYSE_SYMBOLS = {
    "CRM.US", "MCD.US", "JPM.US", "BAC.US", "LLY.US", "UNH.US",
    "CAT.US", "GE.US", "PG.US", "XOM.US", "WMT.US", "KO.US", "JNJ.US", "GS.US", "MS.US", "C.US",
}

INDEX_QT_MAP = {
    "000001.SH": "sh000001",
    "399001.SZ": "sz399001",
    "399006.SZ": "sz399006",
    "000300.SH": "sh000300",
    "SPX.US": "usINX",
    "IXIC.US": "usIXIC",
}

INDEX_KLINE_MAP = {
    "000001.SH": ("fqkline", "sh000001"),
    "399001.SZ": ("fqkline", "sz399001"),
    "399006.SZ": ("fqkline", "sz399006"),
    "000300.SH": ("fqkline", "sh000300"),
    "SPX.US": ("usfqkline", "us.INX"),
    "IXIC.US": ("usfqkline", "us.IXIC"),
}


def to_tencent_qt_code(symbol: str) -> str:
    s = symbol.strip().upper()
    if s in INDEX_QT_MAP:
        return INDEX_QT_MAP[s]
    if s.endswith(".SH"):
        return "sh" + s[:-3]
    if s.endswith(".SZ"):
        return "sz" + s[:-3]
    if s.endswith(".HK"):
        return "hk" + s[:-3].zfill(5)
    if s.endswith(".US"):
        return "us" + s[:-3]
    return s


def to_tencent_kline_params(symbol: str) -> tuple[str, str]:
    s = symbol.strip().upper()
    if s in INDEX_KLINE_MAP:
        return INDEX_KLINE_MAP[s]
    if s.endswith(".SH"):
        return ("fqkline", "sh" + s[:-3])
    if s.endswith(".SZ"):
        return ("fqkline", "sz" + s[:-3])
    if s.endswith(".HK"):
        return ("hkfqkline", "hk" + s[:-3].zfill(5))
    if s.endswith(".US"):
        ticker = s[:-3]
        suffix = ".N" if s in NYSE_SYMBOLS else ".OQ"
        return ("usfqkline", f"us{ticker}{suffix}")
    return ("fqkline", s)


def _safe_float(val: str, default: float = 0.0) -> float:
    try:
        v = float(val)
        return v
    except (ValueError, TypeError):
        return default


class TencentMarketFetcher(BaseMarketFetcher):
    name = "tencent"
    priority = 1
    description = "腾讯财经公开实时行情与前复权历史日线（支持 A股 / 美股 / 港股 / 指数，零配置免费）"

    def __init__(self) -> None:
        self._client = httpx.Client(
            trust_env=False,
            timeout=10.0,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"},
        )

    def is_available(self) -> bool:
        return True

    def fetch_quotes(self, symbols: list[str]) -> dict[str, RealQuote]:
        if not symbols:
            return {}
        code_to_sym = {to_tencent_qt_code(sym): sym for sym in symbols}
        codes = list(code_to_sym.keys())
        out: dict[str, RealQuote] = {}

        # Batch in chunks of 40
        for i in range(0, len(codes), 40):
            batch = codes[i : i + 40]
            url = f"https://qt.gtimg.cn/q={','.join(batch)}"
            resp = self._client.get(url)
            resp.raise_for_status()
            text = resp.content.decode("gbk", errors="ignore")
            for line in text.strip().splitlines():
                if '="' not in line:
                    continue
                lhs, rhs = line.split('="', 1)
                qt_code = lhs.replace("v_", "").strip()
                raw = rhs.rstrip('";')
                parts = raw.split("~")
                if len(parts) < 35:
                    continue
                sym = code_to_sym.get(qt_code)
                if not sym:
                    continue
                price = _safe_float(parts[3])
                prev_close = _safe_float(parts[4])
                if price <= 0:
                    price = prev_close
                open_px = _safe_float(parts[5], price)
                volume = _safe_float(parts[6])
                bid1_p = _safe_float(parts[9], price)
                bid1_s = _safe_float(parts[10], 100.0)
                ask1_p = _safe_float(parts[19], price)
                ask1_s = _safe_float(parts[20], 100.0)
                quote_time = parts[30] if len(parts) > 30 else ""
                change = _safe_float(parts[31], price - prev_close)
                change_pct = _safe_float(parts[32], ((price - prev_close) / prev_close * 100.0) if prev_close > 0 else 0.0)
                high = _safe_float(parts[33], max(price, open_px))
                low = _safe_float(parts[34], min(price, open_px))
                turnover = _safe_float(parts[37]) if len(parts) > 37 else 0.0
                pe_ttm = _safe_float(parts[39]) if len(parts) > 39 and parts[39] else None
                mcap_yi = _safe_float(parts[45]) if len(parts) > 45 and parts[45] else None
                pb = _safe_float(parts[46]) if len(parts) > 46 and parts[46] else None

                # Tencent reports A-share/US market cap in 亿元 -> convert to 万亿 (/ 10000)
                mcap_t = round(mcap_yi / 10000.0, 2) if (mcap_yi and mcap_yi > 0) else None
                if pe_ttm is not None and pe_ttm <= 0:
                    pe_ttm = None
                if pb is not None and pb <= 0:
                    pb = None

                out[sym] = RealQuote(
                    symbol=sym,
                    name=parts[1].strip() or sym,
                    price=round(price, 2),
                    prev_close=round(prev_close, 2),
                    open=round(open_px, 2),
                    high=round(high, 2),
                    low=round(low, 2),
                    change=round(change, 2),
                    change_pct=round(change_pct, 2),
                    volume=volume,
                    turnover=turnover,
                    pe_ttm=round(pe_ttm, 2) if pe_ttm else None,
                    pb=round(pb, 2) if pb else None,
                    market_cap_t=mcap_t,
                    bid1_price=round(bid1_p, 2) if bid1_p > 0 else round(price, 2),
                    bid1_size=bid1_s if bid1_s > 0 else 100,
                    ask1_price=round(ask1_p, 2) if ask1_p > 0 else round(price, 2),
                    ask1_size=ask1_s if ask1_s > 0 else 100,
                    quote_time=quote_time,
                    source="腾讯财经实时",
                )
        return out

    def fetch_daily_bars(self, symbol: str, days: int = 360) -> list[RealDailyBar]:
        endpoint, tcode = to_tencent_kline_params(symbol)
        bars = self._query_kline(endpoint, tcode, days)
        # If US stock failed with .OQ/.N, automatically try the opposite US exchange suffix
        if not bars and symbol.upper().endswith(".US") and symbol.upper() not in INDEX_KLINE_MAP:
            alt = tcode.replace(".OQ", ".N") if ".OQ" in tcode else tcode.replace(".N", ".OQ")
            bars = self._query_kline(endpoint, alt, days)
        return bars

    def _query_kline(self, endpoint: str, tcode: str, days: int) -> list[RealDailyBar]:
        url = f"https://web.ifzq.gtimg.cn/appstock/app/{endpoint}/get?param={tcode},day,,,{days},qfq"
        resp = self._client.get(url)
        resp.raise_for_status()
        payload = resp.json()
        data = payload.get("data")
        if not isinstance(data, dict) or not data:
            return []
        node = next(iter(data.values()))
        if not isinstance(node, dict):
            return []
        raw_rows = node.get("qfqday") or node.get("day") or []
        bars: list[RealDailyBar] = []
        for row in raw_rows:
            if not isinstance(row, list) or len(row) < 6:
                continue
            d_str = str(row[0])
            o = _safe_float(row[1])
            c = _safe_float(row[2])
            h = _safe_float(row[3])
            l = _safe_float(row[4])
            v = _safe_float(row[5])
            if c <= 0:
                continue
            bars.append(RealDailyBar(date=d_str, open=round(o, 2), high=round(h, 2), low=round(l, 2), close=round(c, 2), volume=v))
        return bars

    def fetch_intraday(self, symbol: str) -> dict[str, Any] | None:
        qt_code = to_tencent_qt_code(symbol)
        # Minute endpoint supports A-share & HK directly
        if qt_code.startswith(("sh", "sz", "hk")):
            url = f"https://web.ifzq.gtimg.cn/appstock/app/minute/query?code={qt_code}"
            resp = self._client.get(url)
            resp.raise_for_status()
            data = resp.json().get("data", {}).get(qt_code, {})
            rows = data.get("data", {}).get("data", []) if isinstance(data, dict) else []
            if rows:
                times, values = [], []
                for item in rows:
                    parts = str(item).split(" ")
                    if len(parts) >= 2:
                        hhmm = parts[0]
                        times.append(f"{hhmm[:2]}:{hhmm[2:]}" if len(hhmm) == 4 else hhmm)
                        values.append(_safe_float(parts[1]))
                if values:
                    return {"times": times, "values": values, "source": "腾讯财经实时分时"}
        return None
