"""Dual-market (US / A-Share / HK) market data, OHLCV, technical indicators, fundamentals & heatmap engine."""

from __future__ import annotations

import hashlib
import math
from dataclasses import asdict, dataclass
from datetime import date, timedelta
from functools import lru_cache
from typing import Any

import numpy as np


@dataclass(frozen=True)
class SecurityMeta:
    symbol: str
    short_code: str
    name: str
    en_name: str
    market: str          # 美股 | A股 | 港股
    exchange: str        # NASDAQ | NYSE | SSE | SZSE | HKEX
    currency: str        # USD | CNY | HKD
    sector: str          # 11 standardized sectors
    price: float
    change_pct: float
    market_cap_t: float  # Trillion in local/normalized display unit (万亿)
    pe_ttm: float
    pe_fwd: float
    pb: float
    roe: float           # %
    dividend_yield: float # %
    revenue_b: float     # Billion
    rev_yoy: float       # %
    profit_yoy: float    # %
    beta: float
    vol_annual: float    # %
    turnover_b: float    # Billion
    profile: str


SECURITIES: list[SecurityMeta] = [
    # ── 美股核心 (US Core) ──
    SecurityMeta("AAPL.US", "AAPL", "苹果公司", "Apple Inc.", "美股", "NASDAQ", "USD", "信息技术",
                 189.98, 1.66, 2.93, 31.2, 28.6, 44.5, 147.2, 0.52, 385.78, 2.4, 5.1, 1.18, 22.4, 9.88,
                 "苹果公司 (Apple Inc.) 设计、制造并销售智能手机、个人电脑、平板电脑、可穿戴设备及相关服务，业务覆盖全球。"),
    SecurityMeta("NVDA.US", "NVDA", "英伟达", "NVIDIA Corp.", "美股", "NASDAQ", "USD", "信息技术",
                 1148.25, 2.83, 2.87, 64.5, 42.1, 52.8, 91.5, 0.03, 79.77, 125.8, 288.4, 1.72, 46.2, 48.20,
                 "英伟达是全球领先的加速计算与人工智能算力芯片龙头，覆盖数据中心 GPU、CUDA 生态与自动驾驶平台。"),
    SecurityMeta("MSFT.US", "MSFT", "微软", "Microsoft Corp.", "美股", "NASDAQ", "USD", "信息技术",
                 430.16, 1.14, 3.09, 36.8, 32.4, 12.6, 38.4, 0.71, 236.58, 15.7, 20.1, 0.94, 21.8, 8.65,
                 "微软提供 Azure 云计算、Microsoft 365 生产力套件、Windows 操作系统及企业级 AI Copilot 服务。"),
    SecurityMeta("AMD.US", "AMD", "超威半导体", "AMD Inc.", "美股", "NASDAQ", "USD", "信息技术",
                 166.90, 2.69, 0.27, 48.2, 34.5, 4.8, 12.4, 0.0, 22.80, 9.2, 18.5, 1.65, 43.1, 7.92,
                 "AMD 设计高性能 CPU 与数据中心 GPU，在服务器处理器与 AI 加速卡市场持续提升份额。"),
    SecurityMeta("CRM.US", "CRM", "赛富时", "Salesforce Inc.", "美股", "NYSE", "USD", "信息技术",
                 272.40, 1.94, 0.26, 39.4, 27.1, 4.5, 11.8, 0.58, 35.75, 11.0, 32.4, 1.15, 28.5, 2.34,
                 "全球领先的企业级 CRM 云软件平台，集成 Data Cloud 与 Agentforce AI 自动化能力。"),
    SecurityMeta("CSCO.US", "CSCO", "思科", "Cisco Systems", "美股", "NASDAQ", "USD", "信息技术",
                 47.82, 0.84, 0.19, 15.6, 13.8, 4.2, 26.8, 3.35, 53.80, -3.2, -4.1, 0.85, 19.2, 1.12,
                 "全球网络通信设备与企业级网络安全基础设施领导者。"),
    SecurityMeta("AMZN.US", "AMZN", "亚马逊", "Amazon.com Inc.", "美股", "NASDAQ", "USD", "可选消费",
                 183.13, 1.40, 1.90, 49.8, 36.2, 8.9, 19.6, 0.0, 590.74, 12.5, 84.2, 1.19, 27.9, 7.45,
                 "全球最大的电子商务平台与 AWS 云计算服务商，同时布局数字广告与物流履约网络。"),
    SecurityMeta("TSLA.US", "TSLA", "特斯拉", "Tesla Inc.", "美股", "NASDAQ", "USD", "可选消费",
                 179.24, 3.17, 0.57, 45.6, 51.2, 9.1, 18.2, 0.0, 94.75, 3.8, -12.4, 1.95, 51.8, 16.40,
                 "全球电动汽车、储能系统及 FSD 自动驾驶与人形机器人创新龙头企业。"),
    SecurityMeta("MCD.US", "MCD", "麦当劳", "McDonald's Corp.", "美股", "NYSE", "USD", "可选消费",
                 258.90, 0.82, 0.19, 22.1, 20.5, 0.0, 42.0, 2.58, 25.70, 5.6, 7.2, 0.68, 16.4, 0.94,
                 "全球特许经营快餐餐饮龙头，现金流稳健、股息持续增长。"),
    SecurityMeta("META.US", "META", "Meta Platforms", "Meta Platforms", "美股", "NASDAQ", "USD", "通信服务",
                 478.22, 2.67, 1.23, 27.4, 22.8, 8.1, 33.4, 0.42, 142.70, 22.8, 68.5, 1.28, 34.6, 6.80,
                 "运营 Facebook、Instagram、WhatsApp 社交生态，大力投入 Llama 开源大模型与 AI 广告推荐引擎。"),
    SecurityMeta("GOOGL.US", "GOOGL", "谷歌", "Alphabet Inc.", "美股", "NASDAQ", "USD", "通信服务",
                 174.60, 1.42, 2.16, 26.8, 22.9, 7.4, 29.2, 0.46, 318.10, 13.8, 31.4, 1.06, 25.1, 5.12,
                 "全球搜索引擎、YouTube、Android 与 Google Cloud 及 Gemini AI 核心科技巨头。"),
    SecurityMeta("NFLX.US", "NFLX", "奈飞", "Netflix Inc.", "美股", "NASDAQ", "USD", "通信服务",
                 646.75, 1.74, 0.28, 44.2, 33.6, 13.1, 29.5, 0.0, 34.90, 14.8, 45.2, 1.24, 33.2, 2.68,
                 "全球流媒体娱乐龙头，广告订阅分层与密码共享治理驱动会员与自由现金流高增。"),
    SecurityMeta("JPM.US", "JPM", "摩根大通", "JPMorgan Chase", "美股", "NYSE", "USD", "金融",
                 196.09, -0.89, 0.63, 12.1, 11.8, 1.85, 16.2, 2.34, 162.40, 11.2, 14.5, 1.08, 20.5, 2.45,
                 "美国资产规模最大的全能型银行，涵盖零售金融、投资银行与资产管理业务。"),
    SecurityMeta("BAC.US", "BAC", "美国银行", "Bank of America", "美股", "NYSE", "USD", "金融",
                 39.42, -0.77, 0.31, 13.2, 11.9, 1.15, 9.8, 2.44, 98.60, 3.1, -2.4, 1.22, 24.8, 1.80,
                 "美国核心商业银行与财富管理机构，受利率周期与净息差影响显著。"),
    SecurityMeta("LLY.US", "LLY", "礼来", "Eli Lilly and Co.", "美股", "NYSE", "USD", "医疗保健",
                 820.34, 1.05, 0.83, 118.5, 58.2, 56.4, 52.1, 0.63, 35.90, 26.0, 58.4, 0.52, 28.4, 2.95,
                 "全球医药创新龙头，GLP-1 代谢与减重药物管线引领全球高成长。"),
    SecurityMeta("UNH.US", "UNH", "联合健康", "UnitedHealth Group", "美股", "NYSE", "USD", "医疗保健",
                 495.40, 0.76, 0.46, 20.4, 17.8, 5.1, 24.6, 1.52, 379.50, 10.2, 7.8, 0.62, 19.6, 1.98,
                 "美国最大的健康保险与 Optum 医疗健康数据服务集团。"),
    SecurityMeta("CAT.US", "CAT", "卡特彼勒", "Caterpillar Inc.", "美股", "NYSE", "USD", "工业",
                 338.50, 0.67, 0.17, 15.8, 15.1, 8.8, 56.2, 1.54, 67.10, 6.4, 24.5, 1.14, 25.4, 1.24,
                 "全球工程机械、矿山设备与燃气轮机龙头，受益基建与数据中心电力需求。"),
    SecurityMeta("GE.US", "GE", "GE航空", "GE Aerospace", "美股", "NYSE", "USD", "工业",
                 165.10, 1.21, 0.18, 36.2, 31.8, 7.6, 22.4, 0.68, 35.20, 12.1, 38.6, 1.18, 27.2, 1.46,
                 "全球民用与军用航空发动机及售后维保核心供应商。"),
    SecurityMeta("PG.US", "PG", "宝洁", "Procter & Gamble", "美股", "NYSE", "USD", "日常消费",
                 164.54, -0.18, 0.39, 26.2, 24.1, 7.9, 31.2, 2.45, 84.00, 3.2, 6.4, 0.46, 14.2, 1.18,
                 "全球日化消费品防御核心资产，连续 68 年上调现金股息。"),
    SecurityMeta("XOM.US", "XOM", "埃克森美孚", "Exxon Mobil Corp.", "美股", "NYSE", "USD", "能源",
                 116.20, -1.46, 0.49, 13.8, 12.6, 2.15, 16.5, 3.28, 336.40, -6.2, -8.5, 0.88, 22.8, 2.31,
                 "全球一体化油气能源巨头，兼具高自由现金流与高股息特征。"),

    # ── A股核心 (China A-Share Core) ──
    SecurityMeta("600519.SH", "600519", "贵州茅台", "Kweichow Moutai", "A股", "SSE", "CNY", "日常消费",
                 1702.00, 1.61, 2.14, 26.8, 23.5, 9.4, 34.2, 3.12, 150.56, 18.0, 19.2, 0.86, 22.6, 5.42,
                 "中国高端酱香白酒绝对龙头，拥有极强品牌壁垒、现金流与长期 ROE 护城河。"),
    SecurityMeta("000858.SZ", "000858", "五粮液", "Wuliangye Yibin", "A股", "SZSE", "CNY", "日常消费",
                 147.50, -0.55, 0.57, 18.4, 16.5, 4.3, 24.1, 3.45, 83.27, 12.6, 13.2, 0.98, 26.8, 2.86,
                 "浓香型高端白酒龙头企业，现金分红率持续提升，估值具备安全边际。"),
    SecurityMeta("300750.SZ", "300750", "宁德时代", "CATL", "A股", "SZSE", "CNY", "电力设备",
                 184.60, 0.91, 0.81, 18.2, 15.8, 4.1, 23.8, 2.68, 400.92, 22.0, 43.6, 1.24, 33.4, 4.92,
                 "全球动力电池与储能电池市占率第一龙头，技术研发与全球供应链领先。"),
    SecurityMeta("002594.SZ", "002594", "比亚迪", "BYD Co. Ltd.", "A股", "SZSE", "CNY", "可选消费",
                 236.80, 1.54, 0.69, 21.6, 18.2, 4.8, 22.5, 1.32, 602.32, 42.0, 80.7, 1.18, 30.8, 3.74,
                 "全球新能源汽车销量冠军，具备电池、电控与整车垂直一体化制造优势。"),
    SecurityMeta("688981.SH", "688981", "中芯国际", "SMIC", "A股", "SSE", "CNY", "信息技术",
                 49.85, 1.94, 0.40, 68.4, 52.0, 2.6, 4.2, 0.0, 45.25, -8.6, -24.1, 1.42, 38.5, 3.85,
                 "中国内地技术最先进、规模最大的晶圆代工企业，国产半导体替代核心标的。"),
    SecurityMeta("002475.SZ", "002475", "立讯精密", "Luxshare Precision", "A股", "SZSE", "CNY", "信息技术",
                 34.62, 1.42, 0.25, 20.8, 17.4, 4.2, 20.4, 0.88, 231.90, 8.4, 19.5, 1.34, 35.2, 2.64,
                 "消费电子、汽车电子与 AI 服务器高速互联精密制造全球龙头。"),
    SecurityMeta("600036.SH", "600036", "招商银行", "China Merchants Bank", "A股", "SSE", "CNY", "金融",
                 35.80, -0.42, 0.90, 6.1, 5.8, 0.92, 16.2, 5.45, 339.12, -1.6, 6.2, 0.88, 21.4, 2.95,
                 "中国零售银行标杆，财富管理优势显著，高股息低估值红利核心标的。"),
    SecurityMeta("601318.SH", "601318", "中国平安", "Ping An Insurance", "A股", "SSE", "CNY", "金融",
                 44.15, -0.58, 0.80, 8.8, 7.6, 0.86, 10.4, 5.52, 913.78, 3.8, -12.5, 1.05, 25.2, 3.12,
                 "综合金融与医疗养老生态集团，险资投资弹性与高股息兼具。"),
    SecurityMeta("600276.SH", "600276", "恒瑞医药", "Hengrui Pharma", "A股", "SSE", "CNY", "医疗保健",
                 43.28, -0.63, 0.28, 62.5, 48.0, 6.8, 11.2, 0.46, 22.82, 7.3, 10.1, 0.96, 29.8, 1.84,
                 "中国创新药研发龙头，肿瘤、代谢与自免创新管线加速国际化出海。"),
    SecurityMeta("601899.SH", "601899", "紫金矿业", "Zijin Mining", "A股", "SSE", "CNY", "材料",
                 17.85, -0.27, 0.47, 19.4, 15.6, 4.1, 21.6, 1.95, 293.40, 8.5, 16.8, 1.12, 31.6, 3.24,
                 "全球领先的铜金矿业龙头，资源并购与低成本运营能力突出。"),
    SecurityMeta("600900.SH", "600900", "长江电力", "China Yangtze Power", "A股", "SSE", "CNY", "公用事业",
                 27.45, 0.35, 0.67, 22.8, 20.1, 3.3, 14.5, 3.15, 78.11, 13.4, 16.5, 0.42, 13.8, 1.72,
                 "全球最大水电上市公司，六库联调带来极高确定性现金流与类债防御属性。"),
    SecurityMeta("600941.SH", "600941", "中国移动", "China Mobile", "A股", "SSE", "CNY", "通信服务",
                 104.20, 0.86, 2.23, 16.4, 15.2, 1.65, 10.2, 4.38, 1009.30, 7.7, 5.0, 0.56, 17.5, 1.96,
                 "中国电信与算力网络央企龙头，分红派息率持续提升至 70%+。"),
    SecurityMeta("002230.SZ", "002230", "科大讯飞", "iFLYTEK", "A股", "SZSE", "CNY", "信息技术",
                 45.60, 0.78, 0.11, 145.0, 88.0, 6.2, 4.3, 0.22, 19.65, 4.4, 17.1, 1.48, 41.2, 2.18,
                 "中国智能语音与星火认知大模型龙头，覆盖教育、医疗与政企 AI 场景。"),
    SecurityMeta("600031.SH", "600031", "三一重工", "Sany Heavy Industry", "A股", "SSE", "CNY", "工业",
                 16.42, 0.52, 0.14, 28.4, 21.6, 2.05, 7.2, 1.35, 74.02, -8.4, 5.5, 1.15, 28.9, 1.34,
                 "中国工程机械出海领军企业，海外营收占比超 60%。"),
    SecurityMeta("601857.SH", "601857", "中国石油", "PetroChina", "A股", "SSE", "CNY", "能源",
                 10.12, -0.84, 1.85, 11.2, 10.4, 1.25, 11.4, 4.65, 3011.00, -7.0, 8.3, 0.68, 22.1, 2.15,
                 "国内油气勘探与炼化龙头，受益油价中枢与央企市值管理考核。"),

    # ── 港股代表 (HK Representative) ──
    SecurityMeta("0700.HK", "0700.HK", "腾讯控股", "Tencent Holdings", "港股", "HKEX", "HKD", "通信服务",
                 382.40, 0.22, 3.60, 17.8, 15.4, 3.85, 21.4, 0.92, 609.00, 9.8, 36.2, 1.12, 32.1, 8.40,
                 "中国领先的社交、游戏、金融科技与微信生态互联网巨头，回购力度强劲。"),
]

SECURITY_MAP: dict[str, SecurityMeta] = {s.symbol: s for s in SECURITIES}
SHORT_MAP: dict[str, SecurityMeta] = {s.short_code: s for s in SECURITIES}


def resolve_security(symbol: str) -> SecurityMeta:
    key = symbol.strip().upper()
    if key in SECURITY_MAP:
        return SECURITY_MAP[key]
    if key in SHORT_MAP:
        return SHORT_MAP[key]
    for s in SECURITIES:
        if s.symbol.startswith(key + ".") or s.short_code == key:
            return s
    return SECURITIES[0]


def _seed_from_str(text: str) -> int:
    return int(hashlib.md5(text.encode("utf-8")).hexdigest()[:8], 16)


def _trading_dates(days: int = 240, end_date: date = date(2024, 5, 31)) -> list[str]:
    dates: list[str] = []
    cur = end_date
    while len(dates) < days:
        if cur.weekday() < 5:
            dates.append(cur.isoformat())
        cur -= timedelta(days=1)
    dates.reverse()
    return dates


def _ema(arr: np.ndarray, span: int) -> np.ndarray:
    alpha = 2.0 / (span + 1.0)
    out = np.empty_like(arr, dtype=float)
    out[0] = arr[0]
    for i in range(1, len(arr)):
        out[i] = alpha * arr[i] + (1.0 - alpha) * out[i - 1]
    return out


def _sma(arr: np.ndarray, window: int) -> list[float | None]:
    out: list[float | None] = []
    for i in range(len(arr)):
        if i + 1 < window:
            out.append(None)
        else:
            out.append(round(float(np.mean(arr[i + 1 - window : i + 1])), 2))
    return out


def _rsi(closes: np.ndarray, period: int = 14) -> list[float | None]:
    deltas = np.diff(closes, prepend=closes[0])
    gains = np.where(deltas > 0, deltas, 0.0)
    losses = np.where(deltas < 0, -deltas, 0.0)
    avg_gain = _ema(gains, period)
    avg_loss = _ema(losses, period)
    out: list[float | None] = []
    for i in range(len(closes)):
        if i < period:
            out.append(None)
        else:
            rs = avg_gain[i] / (avg_loss[i] + 1e-9)
            out.append(round(float(100.0 - 100.0 / (1.0 + rs)), 2))
    return out


@lru_cache(maxsize=64)
def generate_kline_series(symbol: str, timeframe: str = "1D", count: int = 180) -> dict[str, Any]:
    """Generate deterministic realistic OHLCV + MA20/60/120 + BOLL(20,2) + MACD(12,26,9) + RSI(14)."""
    sec = resolve_security(symbol)
    rng = np.random.default_rng(_seed_from_str(f"{sec.symbol}:{timeframe}"))

    total_bars = max(count + 130, 260)
    dates = _trading_dates(total_bars)
    daily_vol = (sec.vol_annual / 100.0) / math.sqrt(252.0)
    tf_scale = {"1m": 0.08, "5m": 0.16, "15m": 0.28, "30m": 0.38, "1h": 0.52, "4h": 0.78, "1D": 1.0, "1W": 2.1, "1M": 4.2}.get(timeframe, 1.0)
    step_vol = daily_vol * tf_scale

    # Generate log returns with slight positive drift and realistic swing cycles
    t = np.linspace(0, 6.5 * math.pi, total_bars)
    cycle = 0.0012 * np.sin(t) + 0.0006 * np.cos(0.45 * t)
    shocks = rng.normal(loc=0.00045 * tf_scale, scale=step_vol, size=total_bars)
    rets = shocks + cycle

    # Anchor final close strictly to sec.price
    raw_path = np.exp(np.cumsum(rets))
    closes = raw_path * (sec.price / raw_path[-1])
    # Ensure last day's change matches sec.change_pct
    prev_close_target = sec.price / (1.0 + sec.change_pct / 100.0)
    closes[-2] = prev_close_target

    opens = np.empty_like(closes)
    highs = np.empty_like(closes)
    lows = np.empty_like(closes)
    volumes = np.empty_like(closes)

    base_vol_shares = max(sec.turnover_b * 1e9 / max(sec.price, 1.0) / 15.0, 2_500_000)
    for i in range(total_bars):
        prev_c = closes[i - 1] if i > 0 else closes[0] * 0.996
        gap = rng.normal(0.0, step_vol * 0.28)
        o = prev_c * (1.0 + gap) if i < total_bars - 1 else prev_close_target * (1.0 + sec.change_pct / 300.0)
        c = closes[i]
        wick_up = abs(rng.normal(0.0, step_vol * 0.55))
        wick_dn = abs(rng.normal(0.0, step_vol * 0.55))
        h = max(o, c) * (1.0 + wick_up)
        l = min(o, c) * (1.0 - wick_dn)
        opens[i], highs[i], lows[i] = o, h, max(l, 0.01)
        vol_mult = 0.65 + 1.8 * abs((c - prev_c) / max(prev_c, 1e-6)) / max(step_vol, 0.005) + rng.uniform(0.0, 0.55)
        volumes[i] = base_vol_shares * vol_mult

    ma20 = _sma(closes, 20)
    ma60 = _sma(closes, 60)
    ma120 = _sma(closes, 120)

    # Bollinger Bands (20, 2)
    bb_upper: list[float | None] = []
    bb_lower: list[float | None] = []
    for i in range(total_bars):
        if i + 1 < 20:
            bb_upper.append(None)
            bb_lower.append(None)
        else:
            win = closes[i + 1 - 20 : i + 1]
            m = float(np.mean(win))
            sd = float(np.std(win))
            bb_upper.append(round(m + 2.0 * sd, 2))
            bb_lower.append(round(m - 2.0 * sd, 2))

    # MACD (12, 26, 9)
    ema12 = _ema(closes, 12)
    ema26 = _ema(closes, 26)
    dif = ema12 - ema26
    dea = _ema(dif, 9)
    hist = (dif - dea) * 2.0

    rsi14 = _rsi(closes, 14)

    # Slice final `count` bars
    sl = slice(total_bars - count, total_bars)
    bars = []
    for idx in range(total_bars - count, total_bars):
        prev_c = closes[idx - 1] if idx > 0 else opens[idx]
        chg = closes[idx] - prev_c
        chg_pct = (chg / prev_c) * 100.0 if prev_c > 0 else 0.0
        bars.append({
            "date": dates[idx],
            "open": round(float(opens[idx]), 2),
            "high": round(float(highs[idx]), 2),
            "low": round(float(lows[idx]), 2),
            "close": round(float(closes[idx]), 2),
            "volume": int(volumes[idx]),
            "change": round(float(chg), 2),
            "change_pct": round(float(chg_pct), 2),
            "ma20": ma20[idx],
            "ma60": ma60[idx],
            "ma120": ma120[idx],
            "bb_upper": bb_upper[idx],
            "bb_lower": bb_lower[idx],
            "macd_dif": round(float(dif[idx]), 3),
            "macd_dea": round(float(dea[idx]), 3),
            "macd_hist": round(float(hist[idx]), 3),
            "rsi14": rsi14[idx],
        })

    return {
        "security": asdict(sec),
        "timeframe": timeframe,
        "bars": bars,
        "bid1": {"price": round(sec.price - 0.01, 2), "size": 1200},
        "ask1": {"price": round(sec.price + 0.01, 2), "size": 900},
        "fundamentals": _build_fundamentals(sec),
    }


def _build_fundamentals(sec: SecurityMeta) -> dict[str, Any]:
    unit = "万亿美元" if sec.currency == "USD" else ("万亿港元" if sec.currency == "HKD" else "万亿人民币")
    rev_unit = "亿美元" if sec.currency == "USD" else ("亿港元" if sec.currency == "HKD" else "亿人民币")
    return {
        "market_cap_display": f"{sec.market_cap_t:.2f} {unit}",
        "pe_ttm": sec.pe_ttm,
        "pe_fwd": sec.pe_fwd,
        "pb": sec.pb,
        "roe": sec.roe,
        "dividend_yield": f"{sec.dividend_yield:.2f}%",
        "revenue_ttm_display": f"{sec.revenue_b * 10:,.1f} {rev_unit}",
        "rev_yoy": sec.rev_yoy,
        "profit_yoy": sec.profit_yoy,
        "profile": sec.profile,
        "quarterly_financials": [
            {"quarter": "2023 Q2", "revenue": round(sec.revenue_b * 0.22, 2), "net_income": round(sec.revenue_b * 0.055, 2), "gross_margin": round(42.0 + (sec.roe % 20), 1)},
            {"quarter": "2023 Q3", "revenue": round(sec.revenue_b * 0.24, 2), "net_income": round(sec.revenue_b * 0.061, 2), "gross_margin": round(42.8 + (sec.roe % 20), 1)},
            {"quarter": "2023 Q4", "revenue": round(sec.revenue_b * 0.28, 2), "net_income": round(sec.revenue_b * 0.072, 2), "gross_margin": round(43.5 + (sec.roe % 20), 1)},
            {"quarter": "2024 Q1", "revenue": round(sec.revenue_b * 0.26, 2), "net_income": round(sec.revenue_b * 0.068, 2), "gross_margin": round(44.1 + (sec.roe % 20), 1)},
        ],
        "analyst_consensus": {
            "rating": "强力买入" if sec.change_pct > 1.2 else ("买入" if sec.change_pct >= 0 else "持有"),
            "buy": 32 if sec.change_pct > 0 else 18,
            "hold": 8,
            "sell": 2,
            "target_mean": round(sec.price * 1.14, 2),
            "target_high": round(sec.price * 1.32, 2),
            "target_low": round(sec.price * 0.91, 2),
        },
        "events": [
            {"date": "2024-05-15", "type": "财报发布", "title": f"{sec.name} 公布最新季度业绩，营收同比 {sec.rev_yoy:+.1f}%"},
            {"date": "2024-05-02", "type": "分红除息", "title": f"年度现金分红派发，当前股息率 {sec.dividend_yield:.2f}%"},
            {"date": "2024-04-18", "type": "机构调研", "title": "管理层更新 AI / 产能扩张及资本开支指引"},
        ],
        "dividends": [
            {"year": "2024", "yield_pct": sec.dividend_yield, "payout_ratio": round(min(72.0, 22.0 + sec.dividend_yield * 10), 1)},
            {"year": "2023", "yield_pct": round(max(0.0, sec.dividend_yield - 0.08), 2), "payout_ratio": round(min(70.0, 20.0 + sec.dividend_yield * 10), 1)},
            {"year": "2022", "yield_pct": round(max(0.0, sec.dividend_yield - 0.14), 2), "payout_ratio": round(min(68.0, 19.0 + sec.dividend_yield * 10), 1)},
        ],
    }


def get_market_indices() -> list[dict[str, Any]]:
    return [
        {"code": "000001.SH", "name": "上证综指", "market": "A股", "last": 3086.81, "change": 12.34, "change_pct": 0.40},
        {"code": "399001.SZ", "name": "深证成指", "market": "A股", "last": 9423.37, "change": 37.21, "change_pct": 0.40},
        {"code": "399006.SZ", "name": "创业板指", "market": "A股", "last": 1835.41, "change": -6.27, "change_pct": -0.34},
        {"code": "000300.SH", "name": "沪深300", "market": "A股", "last": 3584.27, "change": 13.79, "change_pct": 0.39},
        {"code": "SPX.US", "name": "标普500", "market": "美股", "last": 5304.72, "change": 36.88, "change_pct": 0.70},
        {"code": "IXIC.US", "name": "纳斯达克", "market": "美股", "last": 16735.02, "change": 105.37, "change_pct": 0.63},
    ]


def get_macro_calendar() -> list[dict[str, Any]]:
    return [
        {"date": "2024-06-01", "region": "中国", "event": "5月官方制造业 PMI", "forecast": "50.4", "previous": "50.4", "impact": "高"},
        {"date": "2024-06-05", "region": "美国", "event": "ISM 非制造业 PMI", "forecast": "50.8", "previous": "49.4", "impact": "高"},
        {"date": "2024-06-07", "region": "美国", "event": "5月季调后非农就业人口(万人)", "forecast": "18.5", "previous": "17.5", "impact": "高"},
        {"date": "2024-06-12", "region": "美国", "event": "美联储 FOMC 利率决议", "forecast": "5.50%", "previous": "5.50%", "impact": "高"},
        {"date": "2024-06-14", "region": "中国", "event": "5月社会融资规模增量(亿元)", "forecast": "21500", "previous": "19870", "impact": "中"},
    ]


def get_index_intraday(index_code: str = "IXIC.US") -> dict[str, Any]:
    """Generate realistic intraday curve for the right-panel Market Index card (Slide 5)."""
    idx_map = {i["code"]: i for i in get_market_indices()}
    meta = idx_map.get(index_code, idx_map["IXIC.US"])
    rng = np.random.default_rng(_seed_from_str(f"intraday:{meta['code']}"))
    times = []
    # 09:30 to 15:00 in 5-min steps
    h, m = 9, 30
    while (h < 15) or (h == 15 and m == 0):
        times.append(f"{h:02d}:{m:02d}")
        m += 5
        if m >= 60:
            m = 0
            h += 1
    n = len(times)
    open_px = meta["last"] - meta["change"] * 0.85
    steps = rng.normal(loc=(meta["last"] - open_px) / n, scale=meta["last"] * 0.0014, size=n)
    curve = open_px + np.cumsum(steps)
    curve[-1] = meta["last"]
    return {
        "code": meta["code"],
        "name": "纳斯达克综合指数" if meta["code"] == "IXIC.US" else meta["name"],
        "short": meta["code"].split(".")[0],
        "last": meta["last"],
        "change": round(meta["last"] - open_px, 2),
        "change_pct": round(((meta["last"] - open_px) / open_px) * 100, 2),
        "open": round(open_px, 2),
        "high": round(float(np.max(curve)), 2),
        "low": round(float(np.min(curve)), 2),
        "turnover": "286.4 亿" if meta["market"] == "美股" else "3,418.2 亿",
        "times": times,
        "values": [round(float(v), 2) for v in curve],
    }


def get_market_heatmap(market: str = "全球", period: str = "1日") -> dict[str, Any]:
    """Build sector treemap heatmap, sector table, and index return contribution (Slide 5)."""
    mult = {"1日": 1.0, "5日": 2.3, "20日": 4.6}.get(period, 1.0)
    if market == "全球":
        pool = SECURITIES
    else:
        pool = [s for s in SECURITIES if s.market == market]
    if not pool:
        pool = SECURITIES

    sectors_dict: dict[str, list[SecurityMeta]] = {}
    for s in pool:
        sectors_dict.setdefault(s.sector, []).append(s)

    treemap_sectors = []
    sector_rows = []
    contributions = []

    for sector_name, stocks in sectors_dict.items():
        total_cap = sum(s.market_cap_t for s in stocks)
        weighted_chg = sum(s.change_pct * mult * s.market_cap_t for s in stocks) / max(total_cap, 1e-6)
        turnover = sum(s.turnover_b for s in stocks) * 120.0
        constituent_count = 140 + (abs(hash(sector_name)) % 450)
        contrib = round(weighted_chg * (total_cap / max(sum(x.market_cap_t for x in pool), 1e-6)) * 1.45, 2)

        children = [
            {
                "symbol": s.symbol,
                "short_code": s.short_code,
                "name": s.name,
                "market": s.market,
                "price": s.price,
                "change_pct": round(s.change_pct * mult, 2),
                "market_cap_t": s.market_cap_t,
                "pe_ttm": s.pe_ttm,
                "turnover_b": s.turnover_b,
            }
            for s in sorted(stocks, key=lambda x: x.market_cap_t, reverse=True)
        ]

        treemap_sectors.append({
            "sector": sector_name,
            "change_pct": round(weighted_chg, 2),
            "market_cap_t": round(total_cap, 2),
            "stocks": children,
        })
        sector_rows.append({
            "sector": sector_name,
            "change_pct": round(weighted_chg, 2),
            "turnover_yi": round(turnover, 1),
            "constituents": constituent_count,
            "market_cap_wan_yi": round(total_cap, 2),
            "pe_median": round(float(np.median([s.pe_ttm for s in stocks])), 1),
            "net_inflow_yi": round(weighted_chg * 18.5, 1),
        })
        contributions.append({
            "sector": sector_name,
            "contribution_pct": contrib,
        })

    treemap_sectors.sort(key=lambda x: x["market_cap_t"], reverse=True)
    sector_rows.sort(key=lambda x: x["change_pct"], reverse=True)
    contributions.sort(key=lambda x: x["contribution_pct"], reverse=True)

    # A-share 6-tile compact heatmap for Slide 1 Workbench
    cn_tiles = [
        {"sector": "电子", "change_pct": 1.42},
        {"sector": "电力设备", "change_pct": 0.91},
        {"sector": "医药生物", "change_pct": -0.63},
        {"sector": "计算机", "change_pct": 0.78},
        {"sector": "机械设备", "change_pct": 0.52},
        {"sector": "有色金属", "change_pct": -0.27},
    ]

    return {
        "market": market,
        "period": period,
        "updated_at": "2024-05-31 15:00:00",
        "sectors": treemap_sectors,
        "sector_table": sector_rows,
        "contributions": contributions,
        "compact_a_tiles": cn_tiles,
        "watchlist": [asdict(s) for s in pool[:10]],
        "index_intraday": get_index_intraday("000300.SH" if market == "A股" else "IXIC.US"),
    }


def screen_securities(
    market: str | None = None,
    sector: str | None = None,
    min_roe: float | None = None,
    max_pe: float | None = None,
    min_div: float | None = None,
    q: str | None = None,
) -> list[dict[str, Any]]:
    res = []
    query = (q or "").strip().lower()
    for s in SECURITIES:
        if market and market != "全部" and s.market != market:
            continue
        if sector and sector != "全部" and s.sector != sector:
            continue
        if min_roe is not None and s.roe < min_roe:
            continue
        if max_pe is not None and s.pe_ttm > max_pe:
            continue
        if min_div is not None and s.dividend_yield < min_div:
            continue
        if query and not (
            query in s.symbol.lower()
            or query in s.short_code.lower()
            or query in s.name.lower()
            or query in s.en_name.lower()
            or query in s.sector.lower()
        ):
            continue
        res.append(asdict(s))
    return res
