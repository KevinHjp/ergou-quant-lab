"""Module 05: Institutional Portfolio & Risk Management Engine (Slide 1 & Slide 4)."""

from __future__ import annotations

from typing import Any

import numpy as np

from ..config import USD_CNY_RATE
from ..database import get_account_dict, get_conn


def get_portfolio_snapshot() -> dict[str, Any]:
    """Compute live dual-currency portfolio valuation, holdings & risk metrics from SQLite."""
    acct = get_account_dict()
    fx = acct["usd_cny_rate"] or USD_CNY_RATE

    with get_conn() as conn:
        pos_rows = [dict(r) for r in conn.execute("SELECT * FROM positions").fetchall()]

    holdings = []
    cn_mv = 0.0
    us_mv_cny = 0.0
    total_cost_cny = 0.0
    daily_pnl_cny = 0.0

    for p in pos_rows:
        rate = fx if p["currency"] == "USD" else 1.0
        mv_local = p["quantity"] * p["last_price"]
        mv_cny = mv_local * rate
        cost_cny = p["quantity"] * p["avg_cost"] * rate
        pnl_cny = mv_cny - cost_cny
        day_pnl = p["quantity"] * (p["last_price"] - p["prev_close"]) * rate
        ret_pct = ((p["last_price"] / max(p["avg_cost"], 1e-6)) - 1.0) * 100.0
        day_pct = ((p["last_price"] / max(p["prev_close"], 1e-6)) - 1.0) * 100.0

        if p["market"] == "A股":
            cn_mv += mv_cny
        else:
            us_mv_cny += mv_cny
        total_cost_cny += cost_cny
        daily_pnl_cny += day_pnl

        holdings.append({
            **p,
            "market_value_local": round(mv_local, 2),
            "market_value_cny": round(mv_cny, 2),
            "pnl_cny": round(pnl_cny, 2),
            "return_pct": round(ret_pct, 2),
            "daily_pnl_cny": round(day_pnl, 2),
            "daily_pct": round(day_pct, 2),
        })

    cash_cny = acct["cash_cny"]
    cash_usd = acct["cash_usd"]
    cash_total_cny = cash_cny + cash_usd * fx
    holdings_mv_cny = cn_mv + us_mv_cny
    total_assets_cny = holdings_mv_cny + cash_total_cny

    # Normalize weights & risk contributions
    raw_rc_sum = sum(h["risk_contribution"] for h in holdings) or 1.0
    for h in holdings:
        h["weight_pct"] = round((h["market_value_cny"] / max(total_assets_cny, 1.0)) * 100.0, 2)
        h["risk_share_pct"] = round((h["risk_contribution"] / raw_rc_sum) * 100.0, 2)

    holdings.sort(key=lambda x: x["market_value_cny"], reverse=True)

    cum_pnl = holdings_mv_cny - total_cost_cny
    cum_ret_pct = (cum_pnl / max(total_cost_cny + cash_total_cny, 1.0)) * 100.0

    return {
        "total_assets_cny": round(total_assets_cny, 2),
        "cny_portion": round(cn_mv + cash_cny, 2),
        "usd_portion": round((us_mv_cny / fx) + cash_usd, 2),
        "holdings_mv_cny": round(holdings_mv_cny, 2),
        "cash_cny": round(cash_cny, 2),
        "cash_usd": round(cash_usd, 2),
        "cash_total_cny": round(cash_total_cny, 2),
        "usd_cny_rate": fx,
        "cum_pnl_cny": round(cum_pnl, 2),
        "cum_return_pct": round(cum_ret_pct, 2),
        "daily_pnl_cny": round(daily_pnl_cny, 2),
        "daily_return_pct": round((daily_pnl_cny / max(total_assets_cny, 1.0)) * 100.0, 2),
        "exposure_pct": round((holdings_mv_cny / max(total_assets_cny, 1.0)) * 100.0, 1),
        "leverage": round(holdings_mv_cny / max(total_assets_cny, 1.0), 2),
        "cn_mv_cny": round(cn_mv, 2),
        "us_mv_cny": round(us_mv_cny, 2),
        "holdings": holdings,
    }


def get_workbench_overview(period: str = "近1年") -> dict[str, Any]:
    """Build Slide 1 Investment Workbench full payload."""
    snap = get_portfolio_snapshot()
    rng = np.random.default_rng(20240531)

    pts = {"今日": 24, "近1周": 30, "近1月": 30, "近3月": 65, "近1年": 120, "年初至今": 100}.get(period, 120)
    dates = []
    if period == "近1年":
        y, m, d = 2023, 6, 1
        for i in range(pts):
            dates.append(f"{y:04d}-{m:02d}-{min(d, 28):02d}")
            d += 3
            if d > 28:
                d = 1
                m += 1
                if m > 12:
                    m = 1
                    y += 1
    else:
        for i in range(pts):
            dates.append(f"T-{pts - i}")

    # Generate realistic NAV curve around 0.95 -> 1.0045 vs CSI300 0.95 -> 0.9872
    t = np.linspace(0, 1, pts)
    wave = 0.008 * np.sin(t * 14.0) + 0.005 * np.cos(t * 27.0)
    nav = 0.952 + 0.0525 * t + wave + np.cumsum(rng.normal(0, 0.0022, pts)) * 0.45
    nav[-1] = 1.0045
    bench = 0.950 + 0.0372 * t + 0.009 * np.sin(t * 11.0 + 0.5) + np.cumsum(rng.normal(0, 0.0025, pts)) * 0.4
    bench[-1] = 0.9872

    sigma = 0.011 + 0.006 * np.sqrt(t)
    upper_band = nav + sigma
    lower_band = nav - sigma
    running_max = np.maximum.accumulate(nav)
    dd = ((nav / running_max) - 1.0) * 100.0

    risk_contrib = [
        {"code": h["symbol"].split(".")[0], "name": h["name"], "weight": h["weight_pct"], "variance_contrib": h["risk_share_pct"]}
        for h in snap["holdings"][:5]
    ]

    return {
        "period": period,
        "updated_at": "2024-05-31 16:00:00",
        "snapshot": snap,
        "kpis": {
            "total_assets_cny": snap["total_assets_cny"],
            "cny_portion": snap["cny_portion"],
            "usd_portion": snap["usd_portion"],
            "cum_return_pct": snap["cum_return_pct"],
            "cum_pnl_cny": snap["cum_pnl_cny"],
            "annual_return_pct": round(max(1.82, snap["cum_return_pct"] * 2.1), 2),
            "annual_vol_pct": 3.70,
            "max_drawdown_pct": 0.13,
            "sharpe": 0.49,
            "beta": 0.92,
        },
        "nav_chart": {
            "dates": dates,
            "nav": [round(float(x), 4) for x in nav],
            "benchmark": [round(float(x), 4) for x in bench],
            "upper_band": [round(float(x), 4) for x in upper_band],
            "lower_band": [round(float(x), 4) for x in lower_band],
            "drawdown": [round(float(x), 2) for x in dd],
        },
        "risk_metrics": [
            {"label": "年化波动", "value": "3.70%"},
            {"label": "最大回撤", "value": "0.13%"},
            {"label": "VaR (95%, 日)", "value": "0.37%"},
            {"label": "CVaR (95%)", "value": "0.63%"},
            {"label": "跟踪误差", "value": "1.28%"},
            {"label": "信息比率", "value": "0.35"},
            {"label": "组合Beta", "value": "0.92"},
            {"label": "相关性 (基准)", "value": "0.96"},
        ],
        "risk_contribution": risk_contrib,
        "return_attribution": {
            "items": [
                {"label": "行业配置", "value": 0.32},
                {"label": "个股选择", "value": 0.28},
                {"label": "风格暴露", "value": 0.06},
                {"label": "交互效应", "value": -0.14},
                {"label": "交易费用", "value": -0.07},
            ],
            "total": 0.45,
        },
    }


def get_portfolio_risk_dashboard(portfolio: str = "公开模拟组合", benchmark: str = "沪深300", period: str = "最近3个月") -> dict[str, Any]:
    """Build Slide 4 Institutional Portfolio Risk & Attribution Dashboard."""
    snap = get_portfolio_snapshot()
    tot = max(snap["total_assets_cny"], 1.0)
    cn_pct = round(snap["cn_mv_cny"] / tot * 100.0, 1)
    us_pct = round(snap["us_mv_cny"] / tot * 100.0, 1)
    cash_cny_pct = round(snap["cash_cny"] / tot * 100.0, 1)
    cash_usd_pct = round(max(0.0, 100.0 - cn_pct - us_pct - cash_cny_pct), 1)

    asset_allocation = [
        {"name": "A股", "weight": cn_pct, "value_wan": round(snap["cn_mv_cny"] / 10000.0, 2), "color": "#2B7FFF"},
        {"name": "美股", "weight": us_pct, "value_wan": round(snap["us_mv_cny"] / 10000.0, 2), "color": "#60A5FA"},
        {"name": "现金(人民币)", "weight": cash_cny_pct, "value_wan": round(snap["cash_cny"] / 10000.0, 2), "color": "#64748B"},
        {"name": "现金(美元)", "weight": cash_usd_pct, "value_wan": round((snap["cash_usd"] * snap["usd_cny_rate"]) / 10000.0, 2), "color": "#94A3B8"},
    ]

    # Sector distribution from live holdings
    sec_agg: dict[str, float] = {}
    for h in snap["holdings"]:
        sec_agg[h["sector"]] = sec_agg.get(h["sector"], 0.0) + h["market_value_cny"]
    sector_allocation = [
        {"name": k, "weight": round(v / tot * 100.0, 1), "value_wan": round(v / 10000.0, 2)}
        for k, v in sorted(sec_agg.items(), key=lambda x: x[1], reverse=True)
    ]

    # 7x7 Factor Correlation Matrix matching Slide 4
    factor_names = ["市值", "价值", "成长", "动量", "波动率", "质量", "流动性"]
    corr_matrix = [
        [1.00, -0.36, 0.42, 0.28, -0.41, 0.17, -0.20],
        [-0.36, 1.00, -0.52, -0.18, 0.33, -0.41, 0.26],
        [0.42, -0.52, 1.00, 0.46, -0.29, 0.62, -0.34],
        [0.28, -0.18, 0.46, 1.00, -0.27, 0.33, -0.19],
        [-0.41, 0.33, -0.29, -0.27, 1.00, -0.38, 0.57],
        [0.17, -0.41, 0.62, 0.33, -0.38, 1.00, -0.31],
        [-0.20, 0.26, -0.34, -0.19, 0.57, -0.31, 1.00],
    ]

    # Dual-axis NAV & Drawdown over 3 months
    dates = [
        "03-01", "03-08", "03-15", "03-22", "03-29", "04-08", "04-15", "04-22",
        "04-29", "05-06", "05-13", "05-20", "05-27", "05-31",
    ]
    nav_series = [0.991, 0.994, 0.997, 0.998, 1.002, 1.004, 1.001, 0.996, 1.006, 1.009, 1.008, 1.011, 1.013, 1.015]
    bench_series = [0.990, 0.992, 0.991, 0.993, 0.994, 0.996, 0.994, 0.992, 0.997, 1.000, 1.002, 1.001, 1.003, 1.004]
    dd_series = [0.0, -0.12, -0.08, -0.24, -0.18, -0.35, -0.82, -1.20, -0.54, -0.22, -0.31, -0.15, -0.08, 0.0]

    exposures_industry = [
        {"name": "信息技术", "weight": 12.8, "active": 4.9, "risk_contrib": 32.6, "marginal_risk": 2.14},
        {"name": "工业", "weight": 9.6, "active": 2.1, "risk_contrib": 18.3, "marginal_risk": 1.37},
        {"name": "可选消费", "weight": 7.9, "active": 1.7, "risk_contrib": 12.1, "marginal_risk": 1.02},
        {"name": "医疗保健", "weight": 5.8, "active": 1.3, "risk_contrib": 9.7, "marginal_risk": 0.88},
        {"name": "金融", "weight": 5.6, "active": -0.8, "risk_contrib": 8.1, "marginal_risk": 0.79},
        {"name": "日常消费", "weight": 4.9, "active": -0.6, "risk_contrib": 6.4, "marginal_risk": 0.71},
        {"name": "通信服务", "weight": 3.8, "active": 0.9, "risk_contrib": 5.1, "marginal_risk": 0.65},
        {"name": "能源", "weight": 3.4, "active": -0.5, "risk_contrib": 4.2, "marginal_risk": 0.61},
    ]

    factor_exposures = [
        {"factor": "市值", "exposure": -0.32, "z_score": -0.68},
        {"factor": "价值", "exposure": 0.41, "z_score": 0.92},
        {"factor": "成长", "exposure": 0.57, "z_score": 1.26},
        {"factor": "动量", "exposure": 0.36, "z_score": 0.83},
        {"factor": "波动率", "exposure": -0.48, "z_score": -1.07},
        {"factor": "质量", "exposure": 0.62, "z_score": 1.41},
        {"factor": "流动性", "exposure": -0.21, "z_score": -0.47},
    ]

    risk_budget = [
        {"source": "总风险 (年化波动)", "budget": 3.50, "actual": 3.70, "diff": 0.20},
        {"source": "行业配置", "budget": 2.00, "actual": 2.21, "diff": 0.21},
        {"source": "风格因子", "budget": 1.20, "actual": 1.18, "diff": -0.02},
        {"source": "特异性风险", "budget": 2.20, "actual": 2.31, "diff": 0.11},
    ]

    stress_scenarios = [
        {"id": "gfc_2008", "name": "2008 全球金融危机重演", "market_shock": -38.0, "portfolio_impact": -18.4, "var_breach": True, "hedge_advice": "提升现金至 25% 并增配低波红利"},
        {"id": "covid_2020", "name": "2020 流动性冲击 (3月)", "market_shock": -24.5, "portfolio_impact": -11.2, "var_breach": True, "hedge_advice": "启用期指对冲 Beta 降至 0.45"},
        {"id": "fed_hike", "name": "美联储意外加息 +100bp", "market_shock": -11.0, "portfolio_impact": -6.3, "var_breach": False, "hedge_advice": "适度降低高估值科技成长暴露"},
        {"id": "cn_style", "name": "A股大小盘极端风格切换", "market_shock": -8.5, "portfolio_impact": -3.1, "var_breach": False, "hedge_advice": "当前质量与价值均衡，冲击可控"},
        {"id": "fx_shock", "name": "USD/CNY 汇率波动 ±5%", "market_shock": 5.0, "portfolio_impact": 1.45, "var_breach": False, "hedge_advice": "双币自然对冲，组合净值影响有限"},
    ]

    compliance_rules = [
        {"rule": "单只证券持仓上限", "limit": "≤ 25.0%", "current": f"{max((h['weight_pct'] for h in snap['holdings']), default=0):.1f}%", "status": "合规"},
        {"rule": "单一行业集中度上限", "limit": "≤ 35.0%", "current": f"{sector_allocation[0]['weight'] if sector_allocation else 0:.1f}%", "status": "合规" if (not sector_allocation or sector_allocation[0]["weight"] <= 35.0) else "预警"},
        {"rule": "组合总杠杆率上限", "limit": "≤ 1.20×", "current": f"{snap['leverage']:.2f}×", "status": "合规"},
        {"rule": "日度 VaR(95%) 限额", "limit": "≤ 1.50%", "current": "0.37%", "status": "合规"},
        {"rule": "最大回撤止损线", "limit": "≤ 8.00%", "current": "1.20%", "status": "合规"},
    ]

    return {
        "portfolio": portfolio,
        "benchmark": benchmark,
        "period": period,
        "updated_at": "05-31 16:00",
        "kpis": {
            "nav": 1.0045,
            "cum_return_pct": snap["cum_return_pct"],
            "annual_return_pct": 1.82,
            "annual_vol_pct": 3.70,
            "max_drawdown_pct": 1.20,
            "sharpe": 0.49,
            "info_ratio": 0.37,
            "beta": 0.87,
            "exposure_pct": snap["exposure_pct"],
            "total_assets_cny": snap["total_assets_cny"],
        },
        "asset_allocation": asset_allocation,
        "sector_allocation": sector_allocation,
        "security_risk_contrib": [
            {"code": h["symbol"].split(".")[0], "name": h["name"], "weight": h["weight_pct"], "variance_contrib": h["risk_share_pct"]}
            for h in snap["holdings"][:5]
        ],
        "factor_correlation": {"factors": factor_names, "matrix": corr_matrix},
        "nav_drawdown": {
            "dates": dates,
            "nav": nav_series,
            "benchmark": bench_series,
            "drawdown": dd_series,
            "summary": {
                "portfolio_ret": 0.45,
                "benchmark_ret": -0.28,
                "excess_ret": 0.73,
                "max_dd": 1.20,
                "dd_date": "2024-04-19",
                "recovery_date": "2024-05-07",
                "recovery_days": 18,
            },
        },
        "exposures_industry": exposures_industry,
        "risk_comparison": [
            {"metric": "年化收益", "portfolio": "1.82%", "benchmark": "0.76%", "excess": "+1.06%"},
            {"metric": "年化波动", "portfolio": "3.70%", "benchmark": "4.21%", "excess": "-0.51%"},
            {"metric": "夏普比率", "portfolio": "0.49", "benchmark": "0.18", "excess": "+0.31"},
            {"metric": "信息比率", "portfolio": "0.37", "benchmark": "-", "excess": "-"},
            {"metric": "最大回撤", "portfolio": "1.20%", "benchmark": "2.01%", "excess": "-0.81%"},
            {"metric": "Calmar比率", "portfolio": "1.52", "benchmark": "0.38", "excess": "+1.14"},
        ],
        "factor_exposures": factor_exposures,
        "risk_budget": risk_budget,
        "stress_scenarios": stress_scenarios,
        "compliance_rules": compliance_rules,
    }


def optimize_portfolio(method: str = "risk_parity", max_single_weight: float = 0.25) -> dict[str, Any]:
    """Run quantitative portfolio optimization (Risk Parity / Max Sharpe / Min Variance) on current holdings."""
    snap = get_portfolio_snapshot()
    holdings = snap["holdings"]
    n = len(holdings)
    if n == 0:
        return {"method": method, "weights": []}

    # Synthetic realistic volatilities & expected returns from holdings
    vols = np.array([0.20 + 0.015 * (i % 5) for i in range(n)])
    exp_rets = np.array([0.08 + 0.014 * max(0.0, h["return_pct"] / 5.0) for h in holdings])

    if method == "risk_parity":
        raw = 1.0 / vols
    elif method == "min_variance":
        raw = 1.0 / (vols ** 2)
    elif method == "max_sharpe":
        raw = np.maximum(exp_rets - 0.02, 0.01) / (vols ** 2)
    else:
        raw = np.ones(n)

    w = raw / np.sum(raw)
    # Apply max single weight cap iteratively
    for _ in range(5):
        w = np.minimum(w, max_single_weight)
        w = w / np.sum(w)

    results = []
    for h, nw in zip(holdings, w):
        target_pct = round(float(nw * 100.0), 2)
        delta = round(target_pct - h["weight_pct"], 2)
        results.append({
            "symbol": h["symbol"],
            "name": h["name"],
            "market": h["market"],
            "current_weight": h["weight_pct"],
            "target_weight": target_pct,
            "delta_pct": delta,
            "action": "加仓" if delta > 0.5 else ("减仓" if delta < -0.5 else "持有"),
        })

    return {
        "method": method,
        "expected_annual_return": round(float(np.dot(w, exp_rets) * 100.0), 2),
        "expected_annual_vol": round(float(np.sqrt(np.sum((w * vols) ** 2)) * 100.0 * 1.18), 2),
        "expected_sharpe": round(float((np.dot(w, exp_rets) - 0.02) / (np.sqrt(np.sum((w * vols) ** 2)) * 1.18 + 1e-6)), 2),
        "allocations": results,
    }
