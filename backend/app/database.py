"""SQLite persistence layer for accounts, positions, orders, fills, strategies, workspaces & logs."""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from typing import Any, Iterator

from .config import DB_PATH, USD_CNY_RATE


@contextmanager
def get_conn() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with get_conn() as conn:
        cur = conn.cursor()
        cur.executescript(
            """
            CREATE TABLE IF NOT EXISTS account_state (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                cash_cny REAL NOT NULL,
                cash_usd REAL NOT NULL,
                usd_cny_rate REAL NOT NULL,
                auto_trading_enabled INTEGER NOT NULL DEFAULT 1,
                emergency_stopped INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS positions (
                symbol TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                market TEXT NOT NULL,
                currency TEXT NOT NULL,
                strategy_id TEXT NOT NULL,
                strategy_name TEXT NOT NULL,
                sector TEXT NOT NULL,
                quantity REAL NOT NULL,
                avg_cost REAL NOT NULL,
                last_price REAL NOT NULL,
                prev_close REAL NOT NULL,
                risk_contribution REAL NOT NULL DEFAULT 5.0
            );

            CREATE TABLE IF NOT EXISTS strategies (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                market_tag TEXT NOT NULL,
                style_tag TEXT NOT NULL,
                status TEXT NOT NULL,
                daily_return REAL NOT NULL,
                annual_return REAL NOT NULL,
                max_drawdown REAL NOT NULL,
                sharpe REAL NOT NULL,
                weight_budget REAL NOT NULL,
                sparkline_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS orders (
                id TEXT PRIMARY KEY,
                symbol TEXT NOT NULL,
                name TEXT NOT NULL,
                market TEXT NOT NULL,
                side TEXT NOT NULL,
                order_type TEXT NOT NULL,
                quantity REAL NOT NULL,
                price REAL NOT NULL,
                filled_qty REAL NOT NULL,
                filled_price REAL NOT NULL,
                fee REAL NOT NULL,
                currency TEXT NOT NULL,
                status TEXT NOT NULL,
                strategy_name TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS execution_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_time TEXT NOT NULL,
                event_type TEXT NOT NULL,
                side TEXT,
                symbol TEXT,
                message TEXT NOT NULL,
                level TEXT NOT NULL DEFAULT 'info'
            );

            CREATE TABLE IF NOT EXISTS workspaces (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                description TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS research_notes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                symbol TEXT,
                tags TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )

        # Seed initial data if empty
        row = cur.execute("SELECT COUNT(*) AS c FROM account_state").fetchone()
        if row["c"] == 0:
            now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            cur.execute(
                """
                INSERT INTO account_state (id, cash_cny, cash_usd, usd_cny_rate, auto_trading_enabled, emergency_stopped, updated_at)
                VALUES (1, 16470.00, 1480.86, ?, 1, 0, ?)
                """,
                (USD_CNY_RATE, now),
            )

        row = cur.execute("SELECT COUNT(*) AS c FROM positions").fetchone()
        if row["c"] == 0:
            seed_positions = [
                ("600519.SH", "贵州茅台", "A股", "CNY", "strat_mf", "多因子增强", "日常消费", 25, 1675.00, 1702.00, 1675.00, 12.36),
                ("000858.SZ", "五粮液", "A股", "CNY", "strat_rot", "行业轮动", "日常消费", 240, 148.32, 147.50, 148.32, 9.21),
                ("300750.SZ", "宁德时代", "A股", "CNY", "strat_evt", "事件驱动", "电力设备", 180, 186.90, 184.60, 186.90, 5.04),
                ("688981.SH", "中芯国际", "A股", "CNY", "strat_mf", "多因子增强", "信息技术", 420, 48.20, 49.85, 48.90, 8.65),
                ("AAPL.US", "Apple Inc.", "美股", "USD", "strat_us", "美股量化精选", "信息技术", 14, 176.20, 189.98, 186.88, 6.71),
                ("NVDA.US", "NVIDIA Corp.", "美股", "USD", "strat_us", "美股量化精选", "信息技术", 4, 634.50, 646.75, 629.00, 10.18),
                ("MSFT.US", "Microsoft", "美股", "USD", "strat_us", "美股量化精选", "信息技术", 4, 412.50, 430.16, 425.33, 5.42),
                ("TSLA.US", "Tesla Inc.", "美股", "USD", "strat_evt", "事件驱动", "可选消费", 6, 171.80, 179.24, 173.74, 6.12),
                ("META.US", "Meta Platforms", "美股", "USD", "strat_us", "美股量化精选", "通信服务", 3, 456.00, 478.22, 465.78, 4.88),
            ]
            cur.executemany(
                """
                INSERT INTO positions
                (symbol, name, market, currency, strategy_id, strategy_name, sector, quantity, avg_cost, last_price, prev_close, risk_contribution)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_positions,
            )

        row = cur.execute("SELECT COUNT(*) AS c FROM strategies").fetchone()
        if row["c"] == 0:
            now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            seed_strategies = [
                ("strat_mf", "多因子增强", "A股", "中性偏多", "running", 0.87, 12.35, 4.21, 1.42, 0.30,
                 json.dumps([1.00, 1.01, 1.005, 1.022, 1.031, 1.028, 1.045, 1.052, 1.061, 1.074, 1.089, 1.123]), now),
                ("strat_rot", "行业轮动", "A股", "行业配置", "running", 0.42, 10.76, 3.98, 1.24, 0.25,
                 json.dumps([1.00, 1.008, 1.015, 1.011, 1.025, 1.033, 1.041, 1.048, 1.052, 1.067, 1.082, 1.107]), now),
                ("strat_us", "美股量化精选", "美股", "多空", "running", 0.63, 14.21, 5.37, 1.56, 0.25,
                 json.dumps([1.00, 1.014, 1.008, 1.031, 1.042, 1.038, 1.061, 1.079, 1.092, 1.114, 1.128, 1.142]), now),
                ("strat_evt", "事件驱动", "双市场", "事件", "running", -0.18, 6.24, 5.97, 0.88, 0.12,
                 json.dumps([1.00, 1.012, 1.018, 1.011, 1.009, 1.021, 1.034, 1.029, 1.042, 1.038, 1.031, 1.026]), now),
                ("strat_arb", "套利增强", "A股", "套利", "paused", 0.00, 4.38, 1.77, 1.85, 0.08,
                 json.dumps([1.00, 1.004, 1.007, 1.011, 1.014, 1.018, 1.022, 1.025, 1.029, 1.033, 1.038, 1.043]), now),
            ]
            cur.executemany(
                """
                INSERT INTO strategies
                (id, name, market_tag, style_tag, status, daily_return, annual_return, max_drawdown, sharpe, weight_budget, sparkline_json, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_strategies,
            )

        row = cur.execute("SELECT COUNT(*) AS c FROM orders").fetchone()
        if row["c"] == 0:
            seed_orders = [
                ("ORD-20261129-001", "AAPL.US", "Apple Inc.", "美股", "BUY", "LIMIT", 10, 189.98, 10, 189.98, 0.57, "USD", "FILLED", "美股量化精选", "2026-11-29 15:28:41"),
                ("ORD-20261129-002", "000858.SZ", "五粮液", "A股", "SELL", "LIMIT", 100, 147.50, 100, 147.50, 18.44, "CNY", "FILLED", "行业轮动", "2026-11-29 15:27:36"),
                ("ORD-20261129-003", "NVDA.US", "NVIDIA Corp.", "美股", "BUY", "MARKET", 2, 646.75, 2, 646.75, 0.32, "USD", "FILLED", "美股量化精选", "2026-11-29 15:24:19"),
                ("ORD-20261129-004", "600519.SH", "贵州茅台", "A股", "BUY", "LIMIT", 10, 1702.00, 0, 0.0, 0.0, "CNY", "PENDING", "多因子增强", "2026-11-29 15:20:07"),
            ]
            cur.executemany(
                """
                INSERT INTO orders
                (id, symbol, name, market, side, order_type, quantity, price, filled_qty, filled_price, fee, currency, status, strategy_name, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_orders,
            )

        row = cur.execute("SELECT COUNT(*) AS c FROM execution_events").fetchone()
        if row["c"] == 0:
            seed_events = [
                ("15:28:41", "成交", "买入", "AAPL.US", "10 @ 189.98 USD，手续费 0.57 USD", "success"),
                ("15:27:36", "委托", "卖出", "000858.SZ", "100 @ 147.50 CNY，行业轮动减仓", "warn"),
                ("15:24:19", "成交", "买入", "NVDA.US", "2 @ 646.75 USD，手续费 0.32 USD", "success"),
                ("15:20:07", "委托", "买入", "600519.SH", "10 @ 限价 1,702.00 CNY", "info"),
                ("15:15:32", "信号", None, "VQM", "多因子增强：调仓触发 (权重偏离 +0.8%)", "info"),
                ("15:10:04", "风控", None, "RISK", "组合杠杆率 1.00×，单票与行业限额均正常", "info"),
                ("15:00:00", "定时", None, "SCHED", "执行日内再平衡计划 (已完成)", "info"),
            ]
            cur.executemany(
                """
                INSERT INTO execution_events (event_time, event_type, side, symbol, message, level)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                seed_events,
            )

        row = cur.execute("SELECT COUNT(*) AS c FROM workspaces").fetchone()
        if row["c"] == 0:
            now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            seed_ws = [
                ("ws-smart", "组合A - 智能投资", "智能投资", "双市场稳健成长自动配置组合", now),
                ("ws-quant", "组合B - 量化研究", "量化研究", "中美双市场 VQM 多因子 Alpha 策略研究", now),
                ("ws-sector", "行业轮动研究", "行业研究", "A股/美股景气度与资金流向轮动监控", now),
                ("ws-alpha", "多因子Alpha", "因子实验", "148 登记因子 IC 衰减与正交合成实验", now),
            ]
            cur.executemany(
                "INSERT INTO workspaces (id, name, category, description, created_at) VALUES (?, ?, ?, ?, ?)",
                seed_ws,
            )

        row = cur.execute("SELECT COUNT(*) AS c FROM research_notes").fetchone()
        if row["c"] == 0:
            now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            seed_notes = [
                (
                    "中美双市场 VQM 多因子季度复盘",
                    "VQM",
                    "多因子,质量,动量",
                    "2021-2024 样本期内质量因子(ROE) IC 均值达 0.067、IC_IR 2.89，与 12M 动量相关性仅 0.33，正交合成后超额收益提升至 +30.66%，最大回撤收敛至 -8.41%。",
                    now,
                ),
                (
                    "AAPL 估值与现金流质量跟踪",
                    "AAPL.US",
                    "美股,信息技术,个股研究",
                    "TTM PE 31.2x，预测 PE 28.6x，近12月营收 3,857.8 亿美元，回购与股息率提供下行保护；布林带中轨 184.73 形成有效支撑。",
                    now,
                ),
            ]
            cur.executemany(
                "INSERT INTO research_notes (title, symbol, tags, content, created_at) VALUES (?, ?, ?, ?, ?)",
                seed_notes,
            )


def get_account_dict() -> dict[str, Any]:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM account_state WHERE id = 1").fetchone()
        return dict(row)
