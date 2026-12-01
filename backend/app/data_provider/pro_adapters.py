"""Pluggable Institutional & Official Data Source Adapters (THS iFinD, QMT xtquant, Tushare Pro, EODHD)."""

from __future__ import annotations

import importlib.util
import os
from typing import Any


def detect_optional_pro_providers() -> list[dict[str, Any]]:
    """Inspect local machine & environment for installed official/institutional quant data SDKs."""
    has_ifind = importlib.util.find_spec("iFinDPy") is not None
    has_xtquant = importlib.util.find_spec("xtquant") is not None
    has_akshare = importlib.util.find_spec("akshare") is not None
    has_yfinance = importlib.util.find_spec("yfinance") is not None
    has_tushare_token = bool(os.getenv("TUSHARE_TOKEN", "").strip())
    has_eodhd_key = bool(os.getenv("EODHD_API_KEY", "").strip())

    return [
        {
            "id": "tencent",
            "name": "腾讯财经实时与前复权日线 (主数据源)",
            "markets": "A股 / 美股 / 港股 / 全球指数",
            "auth_required": False,
            "status": "已激活 (主用)",
            "note": "默认零配置启用，实测延迟 <300ms，自动落盘 SQLite 本地日线库。",
        },
        {
            "id": "eastmoney",
            "name": "东方财富 Push2 历史日线 (灾备源)",
            "markets": "A股 / 港股 / 美股",
            "auth_required": False,
            "status": "已就绪 (容灾)",
            "note": "主数据源异常或超时时自动 Failover 切换。",
        },
        {
            "id": "ifind",
            "name": "同花顺 iFinD 官方数据接口 (iFinDPy)",
            "markets": "A股 / 美股 / 港股 / 宏观 / 财务 / 研报",
            "auth_required": True,
            "status": "已检测到 SDK" if has_ifind else "待配置 (需同花顺 iFinD 账号)",
            "note": "普通看盘版同花顺不开放 API；安装官方 iFinD 终端及 iFinDPy SDK 后可直接切换为正式机构源。",
        },
        {
            "id": "xtquant",
            "name": "券商迅投 miniQMT (xtquant)",
            "markets": "A股 Level-1/Level-2 行情 + 实盘委托",
            "auth_required": True,
            "status": "已检测到 SDK" if has_xtquant else "待配置 (需开通券商 QMT)",
            "note": "国内个人量化最常用的正式实盘与免费高频行情通道。",
        },
        {
            "id": "tushare",
            "name": "Tushare Pro",
            "markets": "A股全市场日线 / 财务时点 / 复权因子",
            "auth_required": True,
            "status": "已配置 Token" if has_tushare_token else "待配置 (设置 TUSHARE_TOKEN)",
            "note": "参考 daily_stock_analysis 多源架构，适合批量全市场历史归档。",
        },
        {
            "id": "eodhd",
            "name": "EODHD 美股全球历史行情",
            "markets": "美股 / 全球 ETF / 公司行动",
            "auth_required": True,
            "status": "已配置 Key" if has_eodhd_key else "待配置 (设置 EODHD_API_KEY)",
            "note": "与二狗量化实验室 V1 蓝图一致的海外历史行情源。",
        },
        {
            "id": "akshare_yfinance",
            "name": "AKShare / YFinance 开源扩展源",
            "markets": "A股 / 美股扩展基本面与板块资金流",
            "auth_required": False,
            "status": f"AKShare:{'已装' if has_akshare else '未装'} · yfinance:{'已装' if has_yfinance else '未装'}",
            "note": "按需通过 pip install akshare yfinance 即可自动识别并启用。",
        },
    ]
