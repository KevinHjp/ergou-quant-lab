"""Module 06: Automated Paper Trading & Execution Command Center (Slide 6)."""

from __future__ import annotations

import json
import uuid
from datetime import datetime
from typing import Any

from ..config import USD_CNY_RATE
from ..database import get_account_dict, get_conn
from .market_data import resolve_security
from .portfolio_risk import get_portfolio_snapshot


def get_execution_command_center() -> dict[str, Any]:
    """Build Slide 6 Auto-Trading Command Center complete payload."""
    acct = get_account_dict()
    snap = get_portfolio_snapshot()

    with get_conn() as conn:
        strategies = []
        for r in conn.execute("SELECT * FROM strategies ORDER BY weight_budget DESC").fetchall():
            d = dict(r)
            d["sparkline"] = json.loads(d.pop("sparkline_json"))
            strategies.append(d)

        orders = [dict(r) for r in conn.execute("SELECT * FROM orders ORDER BY created_at DESC LIMIT 30").fetchall()]
        events = [dict(r) for r in conn.execute("SELECT * FROM execution_events ORDER BY id DESC LIMIT 25").fetchall()]

    running_count = sum(1 for s in strategies if s["status"] == "running")
    paused_count = sum(1 for s in strategies if s["status"] == "paused")
    error_count = sum(1 for s in strategies if s["status"] == "error")

    # 6M NAV series for center chart
    dates = [
        "2026-06-01", "2026-06-22", "2026-07-13", "2026-08-03", "2026-08-24",
        "2026-09-14", "2026-10-13", "2026-11-03", "2026-11-24", "2026-11-29",
    ]
    nav_curve = [0.950, 0.982, 1.005, 1.018, 1.031, 1.052, 1.074, 1.068, 1.091, 1.102]
    bench_curve = [0.950, 0.964, 0.971, 0.978, 0.985, 0.992, 1.004, 1.001, 1.015, 1.021]

    max_single_w = max((h["weight_pct"] for h in snap["holdings"]), default=0.0)
    risk_limits = [
        {"name": "组合总风险 (年化)", "current": 13.3, "limit": 18.0, "unit": "%", "status": "ok"},
        {"name": "最大回撤限额", "current": 4.21, "limit": 8.00, "unit": "%", "status": "ok"},
        {"name": "单一证券权重", "current": round(min(max_single_w, 25.0), 2), "limit": 25.00, "unit": "%", "status": "ok" if max_single_w <= 25.0 else "warn"},
        {"name": "行业集中度", "current": 22.6, "limit": 30.0, "unit": "%", "status": "ok"},
        {"name": "日亏损限额", "current": 0.68, "limit": 2.00, "unit": "%", "status": "ok"},
    ]

    system_health = {
        "score": 92 if acct["emergency_stopped"] else 100,
        "services": [
            {"name": "交易连接", "status": "已暂停" if acct["emergency_stopped"] else "正常", "detail": "紧急停单" if acct["emergency_stopped"] else "延迟 28 ms"},
            {"name": "行情数据", "status": "正常", "detail": "更新 1 s"},
            {"name": "策略引擎", "status": "正常", "detail": f"运行 {running_count}/{len(strategies)}"},
            {"name": "风控引擎", "status": "正常", "detail": "监控中"},
            {"name": "订单网关", "status": "正常", "detail": "通道 2/2"},
            {"name": "数据存储", "status": "正常", "detail": "磁盘 42%"},
        ],
    }

    trade_plans = [
        {"id": "PLAN-01", "strategy": "多因子增强", "symbol": "600519.SH", "name": "贵州茅台", "action": "BUY", "qty": 10, "reason": "月度 VQM 因子再平衡权重 +0.8%", "status": "待审批"},
        {"id": "PLAN-02", "strategy": "美股量化精选", "symbol": "MSFT.US", "name": "Microsoft", "action": "BUY", "qty": 2, "reason": "质量因子排名升至前 5%，触发加仓信号", "status": "待审批"},
        {"id": "PLAN-03", "strategy": "事件驱动", "symbol": "300750.SZ", "name": "宁德时代", "action": "SELL", "qty": 40, "reason": "短期波动放大触发仓位动态缩减", "status": "待审批"},
    ]

    filled_orders = [o for o in orders if o["status"] == "FILLED"]
    total_exec_amt = sum(o["filled_qty"] * o["filled_price"] * (USD_CNY_RATE if o["currency"] == "USD" else 1.0) for o in filled_orders)

    return {
        "auto_trading_enabled": bool(acct["auto_trading_enabled"]),
        "emergency_stopped": bool(acct["emergency_stopped"]),
        "updated_at": acct["updated_at"],
        "account_kpis": {
            "total_assets_cny": snap["total_assets_cny"],
            "cum_pnl_cny": snap["cum_pnl_cny"],
            "cum_return_pct": snap["cum_return_pct"],
            "daily_pnl_cny": snap["daily_pnl_cny"],
            "daily_return_pct": snap["daily_return_pct"],
            "holdings_mv_cny": snap["holdings_mv_cny"],
            "available_cash_cny": snap["cash_total_cny"],
            "leverage": snap["leverage"],
        },
        "strategy_counts": {
            "total": len(strategies),
            "running": running_count,
            "paused": paused_count,
            "error": error_count,
        },
        "strategies": strategies,
        "nav_chart": {
            "dates": dates,
            "nav": nav_curve,
            "benchmark": bench_curve,
            "metrics": {
                "period_return": 8.76,
                "benchmark_return": 3.21,
                "excess_return": 5.55,
                "annual_return": 12.35,
                "max_drawdown": 4.21,
                "annual_vol": 13.28,
                "sharpe": 0.93,
            },
        },
        "positions": snap["holdings"],
        "orders": orders,
        "trade_plans": trade_plans,
        "events": events,
        "risk_limits": risk_limits,
        "system_health": system_health,
        "today_stats": {
            "orders_count": max(12, len(orders)),
            "filled_count": max(10, len(filled_orders)),
            "turnover_cny": round(max(1264320.0, total_exec_amt), 2),
            "fill_rate_pct": 91.7,
        },
    }


def place_simulated_order(
    symbol: str,
    side: str,
    quantity: float,
    order_type: str = "LIMIT",
    price: float | None = None,
    strategy_name: str = "手动研究下单",
) -> dict[str, Any]:
    """Execute a live paper-trading order with pre-trade risk check, cash settlement & position update."""
    acct = get_account_dict()
    if acct["emergency_stopped"]:
        raise ValueError("系统已处于【紧急停单】状态，请先解除紧急停单后再提交委托。")

    sec = resolve_security(symbol)
    side_u = side.upper()
    if side_u not in ("BUY", "SELL"):
        raise ValueError("交易方向必须为 BUY 或 SELL")
    if quantity <= 0:
        raise ValueError("委托数量必须大于 0")

    exec_price = float(price) if (price and price > 0) else sec.price
    notional_local = exec_price * quantity
    # Realistic commission + stamp duty (A-share sell 0.05% stamp + 0.03% comm; US 0.005/sh min 0.30)
    if sec.currency == "USD":
        fee = round(max(0.30, quantity * 0.005), 2)
    else:
        comm = max(5.0, notional_local * 0.00025)
        stamp = notional_local * 0.0005 if side_u == "SELL" else 0.0
        fee = round(comm + stamp, 2)

    now_dt = datetime.now()
    now_str = now_dt.strftime("%Y-%m-%d %H:%M:%S")
    time_str = now_dt.strftime("%H:%M:%S")
    order_id = f"ORD-{now_dt.strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:4].upper()}"

    with get_conn() as conn:
        cur = conn.cursor()
        acct_row = dict(cur.execute("SELECT * FROM account_state WHERE id = 1").fetchone())
        pos_row = cur.execute("SELECT * FROM positions WHERE symbol = ?", (sec.symbol,)).fetchone()
        pos = dict(pos_row) if pos_row else None

        cash_col = "cash_usd" if sec.currency == "USD" else "cash_cny"
        avail_cash = acct_row[cash_col]

        if side_u == "BUY":
            needed = notional_local + fee
            if needed > avail_cash:
                # Auto FX conversion check if opposite currency has enough cash
                fx = acct_row["usd_cny_rate"] or USD_CNY_RATE
                other_col = "cash_cny" if cash_col == "cash_usd" else "cash_usd"
                other_in_local = acct_row[other_col] / fx if cash_col == "cash_usd" else acct_row[other_col] * fx
                if avail_cash + other_in_local < needed:
                    raise ValueError(f"可用资金不足：需要 {needed:,.2f} {sec.currency}，当前双币可用折合不足。")
                deficit = needed - avail_cash
                deduct_other = deficit * fx if cash_col == "cash_usd" else deficit / fx
                cur.execute(
                    f"UPDATE account_state SET {cash_col} = 0, {other_col} = ?, updated_at = ? WHERE id = 1",
                    (round(acct_row[other_col] - deduct_other, 2), now_str),
                )
            else:
                cur.execute(
                    f"UPDATE account_state SET {cash_col} = ?, updated_at = ? WHERE id = 1",
                    (round(avail_cash - needed, 2), now_str),
                )

            if pos:
                new_qty = pos["quantity"] + quantity
                new_cost = ((pos["quantity"] * pos["avg_cost"]) + notional_local) / new_qty
                cur.execute(
                    "UPDATE positions SET quantity = ?, avg_cost = ?, last_price = ? WHERE symbol = ?",
                    (round(new_qty, 4), round(new_cost, 4), exec_price, sec.symbol),
                )
            else:
                cur.execute(
                    """
                    INSERT INTO positions (symbol, name, market, currency, strategy_id, strategy_name, sector, quantity, avg_cost, last_price, prev_close, risk_contribution)
                    VALUES (?, ?, ?, ?, 'strat_manual', ?, ?, ?, ?, ?, ?, 4.5)
                    """,
                    (sec.symbol, sec.name, sec.market, sec.currency, strategy_name, sec.sector, quantity, exec_price, exec_price, exec_price),
                )
        else:
            if not pos or pos["quantity"] < quantity:
                raise ValueError(f"可卖持仓不足：当前持有 {pos['quantity'] if pos else 0} 股，试图卖出 {quantity} 股。")
            proceeds = notional_local - fee
            cur.execute(
                f"UPDATE account_state SET {cash_col} = ?, updated_at = ? WHERE id = 1",
                (round(avail_cash + proceeds, 2), now_str),
            )
            rem_qty = round(pos["quantity"] - quantity, 4)
            if rem_qty <= 1e-6:
                cur.execute("DELETE FROM positions WHERE symbol = ?", (sec.symbol,))
            else:
                cur.execute("UPDATE positions SET quantity = ?, last_price = ? WHERE symbol = ?", (rem_qty, exec_price, sec.symbol))

        cur.execute(
            """
            INSERT INTO orders (id, symbol, name, market, side, order_type, quantity, price, filled_qty, filled_price, fee, currency, status, strategy_name, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'FILLED', ?, ?)
            """,
            (order_id, sec.symbol, sec.name, sec.market, side_u, order_type.upper(), quantity, exec_price, quantity, exec_price, fee, sec.currency, strategy_name, now_str),
        )

        side_cn = "买入" if side_u == "BUY" else "卖出"
        cur.execute(
            "INSERT INTO execution_events (event_time, event_type, side, symbol, message, level) VALUES (?, '成交', ?, ?, ?, ?)",
            (time_str, side_cn, sec.symbol, f"{quantity:g} @ {exec_price:,.2f} {sec.currency}，手续费 {fee:.2f} {sec.currency}", "success"),
        )

    return {
        "order_id": order_id,
        "status": "FILLED",
        "symbol": sec.symbol,
        "name": sec.name,
        "side": side_u,
        "quantity": quantity,
        "filled_price": exec_price,
        "fee": fee,
        "currency": sec.currency,
        "message": f"模拟成交成功：{side_cn} {sec.name} ({sec.symbol}) {quantity:g} 股 @ {exec_price:,.2f} {sec.currency}",
    }


def toggle_strategy_status(strategy_id: str) -> dict[str, Any]:
    now_dt = datetime.now()
    now_str = now_dt.strftime("%Y-%m-%d %H:%M:%S")
    time_str = now_dt.strftime("%H:%M:%S")
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM strategies WHERE id = ?", (strategy_id,)).fetchone()
        if not row:
            raise ValueError("未找到指定策略")
        new_status = "paused" if row["status"] == "running" else "running"
        conn.execute("UPDATE strategies SET status = ?, updated_at = ? WHERE id = ?", (new_status, now_str, strategy_id))
        action_cn = "启动运行" if new_status == "running" else "暂停运行"
        conn.execute(
            "INSERT INTO execution_events (event_time, event_type, side, symbol, message, level) VALUES (?, '信号', NULL, ?, ?, 'info')",
            (time_str, row["name"], f"策略状态切换：{row['name']} 已{action_cn}"),
        )
        return {"id": strategy_id, "name": row["name"], "status": new_status}


def toggle_master_auto_trading(enabled: bool | None = None, emergency_stop: bool | None = None) -> dict[str, Any]:
    now_dt = datetime.now()
    now_str = now_dt.strftime("%Y-%m-%d %H:%M:%S")
    time_str = now_dt.strftime("%H:%M:%S")
    with get_conn() as conn:
        acct = dict(conn.execute("SELECT * FROM account_state WHERE id = 1").fetchone())
        new_auto = int(enabled) if enabled is not None else (0 if acct["auto_trading_enabled"] else 1)
        new_stop = int(emergency_stop) if emergency_stop is not None else acct["emergency_stopped"]
        if emergency_stop is True:
            new_auto = 0
            conn.execute("UPDATE strategies SET status = 'paused', updated_at = ?", (now_str,))
            msg = "触发【紧急停单】指令！全部自动策略已挂起，订单网关已锁定。"
            lvl = "danger"
        elif emergency_stop is False:
            msg = "已解除【紧急停单】锁定，交易通道恢复就绪。"
            lvl = "success"
        else:
            msg = "自动交易总控已开启，实时监听信号与再平衡计划。" if new_auto else "自动交易总控已暂停，保持当前持仓监控。"
            lvl = "info"

        conn.execute(
            "UPDATE account_state SET auto_trading_enabled = ?, emergency_stopped = ?, updated_at = ? WHERE id = 1",
            (new_auto, new_stop, now_str),
        )
        conn.execute(
            "INSERT INTO execution_events (event_time, event_type, side, symbol, message, level) VALUES (?, '风控', NULL, 'SYS', ?, ?)",
            (time_str, msg, lvl),
        )
        return {"auto_trading_enabled": bool(new_auto), "emergency_stopped": bool(new_stop), "message": msg}
