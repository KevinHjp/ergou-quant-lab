"""Main FastAPI Application for ERGOU QUANT · 二狗量化实验室 V1.0."""

from __future__ import annotations

from datetime import datetime
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .config import APP_NAME, APP_VERSION
from .data_provider import data_manager
from .database import get_conn, init_db
from .engine.alpha_engine import analyze_factor, evaluate_custom_factor, get_factor_overview
from .engine.backtest_engine import parse_natural_language_strategy, run_backtest
from .engine.blueprint import generate_daily_report, get_data_foundation_status
from .engine.execution_engine import (
    get_execution_command_center,
    place_simulated_order,
    toggle_master_auto_trading,
    toggle_strategy_status,
)
from .engine.market_data import (
    ALL_SYMBOLS,
    generate_kline_series,
    get_index_intraday,
    get_macro_calendar,
    get_market_heatmap,
    get_market_indices,
    screen_securities,
)
from .engine.portfolio_risk import (
    get_portfolio_risk_dashboard,
    get_workbench_overview,
    optimize_portfolio,
)
from .engine.smart_advisor import (
    ask_ai_assistant,
    generate_smart_plan,
    run_portfolio_health_check,
)

init_db()

app = FastAPI(title=APP_NAME, version=APP_VERSION)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Pydantic Request Models ────────────────────────────────────────────────────

class CustomFactorRequest(BaseModel):
    name: str = "自定义质量动量因子"
    expression: str = "rank(roe) * 0.5 + rank(mom) * 0.3 - rank(vol) * 0.2"
    market: str = "中美双市场"


class BacktestRequest(BaseModel):
    strategy_id: str = "vqm_multi"
    start_date: str = "2021-01-01"
    end_date: str = "2024-05-31"
    benchmark: str = "中美综合指数"
    frequency: str = "日"
    commission_bps: float = 3.0
    slippage_bps: float = 5.0
    custom_weights: dict[str, float] | None = None
    custom_title: str | None = None


class NLStrategyRequest(BaseModel):
    prompt: str = Field(..., min_length=2)


class SmartPlanRequest(BaseModel):
    capital_cny: float = Field(default=200000.0, gt=0)
    risk_level: str = "平衡"
    target_return_pct: float = 10.0
    horizon_months: int = 12
    market_pref: str = "中美均衡"


class AssistantRequest(BaseModel):
    question: str = Field(..., min_length=1)


class OrderRequest(BaseModel):
    symbol: str
    side: str
    quantity: float = Field(..., gt=0)
    order_type: str = "LIMIT"
    price: float | None = None
    strategy_name: str = "手动研究下单"


class MasterToggleRequest(BaseModel):
    enabled: bool | None = None
    emergency_stop: bool | None = None


class OptimizeRequest(BaseModel):
    method: str = "risk_parity"
    max_single_weight: float = 0.25


class WorkspaceCreateRequest(BaseModel):
    name: str = Field(..., min_length=1)
    category: str = "量化研究"
    description: str = ""


class ResearchNoteCreateRequest(BaseModel):
    title: str = Field(..., min_length=1)
    symbol: str = ""
    tags: str = "量化研究"
    content: str = Field(..., min_length=1)


# ── System Health & Global Search ──────────────────────────────────────────────

@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "app": APP_NAME,
        "version": APP_VERSION,
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    }


@app.get("/api/search")
def global_search(q: str = Query(default="")) -> dict[str, Any]:
    secs = screen_securities(q=q)[:8]
    factors = [f for f in get_factor_overview()["factors"] if not q or q.lower() in f["name"].lower() or q.lower() in f["desc"].lower()][:5]
    return {"query": q, "securities": secs, "factors": factors}


# ── Slide 1: Investment Workbench ──────────────────────────────────────────────

@app.get("/api/workbench")
def api_workbench(period: str = Query(default="近1年")) -> dict[str, Any]:
    wb = get_workbench_overview(period=period)
    wb["market_indices"] = get_market_indices()
    wb["macro_calendar"] = get_macro_calendar()
    hm = get_market_heatmap(market="全球")
    wb["compact_a_tiles"] = hm["compact_a_tiles"]
    wb["watchlist"] = hm["watchlist"][:6]
    with get_conn() as conn:
        wb["workspaces"] = [dict(r) for r in conn.execute("SELECT * FROM workspaces ORDER BY created_at ASC").fetchall()]
    return wb


@app.post("/api/workspaces")
def api_create_workspace(req: WorkspaceCreateRequest) -> dict[str, Any]:
    ws_id = f"ws-{int(datetime.now().timestamp())}"
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO workspaces (id, name, category, description, created_at) VALUES (?, ?, ?, ?, ?)",
            (ws_id, req.name, req.category, req.description, now),
        )
    return {"id": ws_id, "name": req.name, "category": req.category, "description": req.description, "created_at": now}


# ── Slide 5 & Slide 2: Market Research, Heatmap, Screener & Stock K-Line ──────

@app.get("/api/market/heatmap")
def api_market_heatmap(
    market: str = Query(default="美股"),
    period: str = Query(default="1日"),
) -> dict[str, Any]:
    return get_market_heatmap(market=market, period=period)


@app.get("/api/market/indices")
def api_market_indices() -> dict[str, Any]:
    return {"indices": get_market_indices(), "macro_calendar": get_macro_calendar()}


@app.get("/api/market/intraday")
def api_index_intraday(code: str = Query(default="IXIC.US")) -> dict[str, Any]:
    return get_index_intraday(code)


@app.get("/api/market/screener")
def api_screener(
    market: str | None = None,
    sector: str | None = None,
    min_roe: float | None = None,
    max_pe: float | None = None,
    min_div: float | None = None,
    q: str | None = None,
) -> dict[str, Any]:
    items = screen_securities(market=market, sector=sector, min_roe=min_roe, max_pe=max_pe, min_div=min_div, q=q)
    return {"count": len(items), "items": items}


@app.get("/api/stock/{symbol}")
def api_stock_detail(symbol: str, timeframe: str = Query(default="1D")) -> dict[str, Any]:
    return generate_kline_series(symbol=symbol, timeframe=timeframe)


# ── Slide 3: Alpha Lab & Multi-Strategy Economic Backtest ─────────────────────

@app.get("/api/alpha/factors")
def api_alpha_factors(market: str = "中美双市场", category: str = "全部") -> dict[str, Any]:
    return get_factor_overview(market=market, category=category)


@app.get("/api/alpha/factors/{factor_id}")
def api_alpha_factor_detail(factor_id: str, market: str = "中美双市场") -> dict[str, Any]:
    return analyze_factor(factor_id=factor_id, market=market)


@app.post("/api/alpha/custom")
def api_alpha_custom(req: CustomFactorRequest) -> dict[str, Any]:
    try:
        return evaluate_custom_factor(name=req.name, expression=req.expression, market=req.market)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/backtest/run")
def api_backtest_run(req: BacktestRequest) -> dict[str, Any]:
    return run_backtest(
        strategy_id=req.strategy_id,
        start_date=req.start_date,
        end_date=req.end_date,
        benchmark=req.benchmark,
        frequency=req.frequency,
        commission_bps=req.commission_bps,
        slippage_bps=req.slippage_bps,
        custom_weights=req.custom_weights,
        custom_title=req.custom_title,
    )


@app.post("/api/backtest/nl")
def api_backtest_nl(req: NLStrategyRequest) -> dict[str, Any]:
    parsed = parse_natural_language_strategy(req.prompt)
    result = run_backtest(
        strategy_id="vqm_multi",
        custom_weights=parsed["weights"],
        custom_title=f"自然语言真实回测: {req.prompt[:32]}",
        universe_override=parsed["universe"],
        rebalance_days=parsed["rebalance_days"],
        top_n=parsed["top_n"],
        commission_bps=parsed["commission_bps"],
        slippage_bps=parsed["slippage_bps"],
    )
    return {"parsed": parsed, "backtest": result}


@app.get("/api/research/notes")
def api_list_notes() -> dict[str, Any]:
    with get_conn() as conn:
        notes = [dict(r) for r in conn.execute("SELECT * FROM research_notes ORDER BY id DESC").fetchall()]
    return {"notes": notes}


@app.post("/api/research/notes")
def api_create_note(req: ResearchNoteCreateRequest) -> dict[str, Any]:
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    with get_conn() as conn:
        cur = conn.execute(
            "INSERT INTO research_notes (title, symbol, tags, content, created_at) VALUES (?, ?, ?, ?, ?)",
            (req.title, req.symbol, req.tags, req.content, now),
        )
        note_id = cur.lastrowid
    return {"id": note_id, "title": req.title, "symbol": req.symbol, "tags": req.tags, "content": req.content, "created_at": now}


# ── Module 04: Smart Investment Mode ──────────────────────────────────────────

@app.post("/api/smart/plan")
def api_smart_plan(req: SmartPlanRequest) -> dict[str, Any]:
    return generate_smart_plan(
        capital_cny=req.capital_cny,
        risk_level=req.risk_level,
        target_return_pct=req.target_return_pct,
        horizon_months=req.horizon_months,
        market_pref=req.market_pref,
    )


@app.get("/api/smart/health")
def api_smart_health() -> dict[str, Any]:
    return run_portfolio_health_check()


@app.post("/api/smart/assistant")
def api_smart_assistant(req: AssistantRequest) -> dict[str, Any]:
    return ask_ai_assistant(req.question)


# ── Slide 4: Institutional Portfolio Risk & Optimization ──────────────────────

@app.get("/api/risk/dashboard")
def api_risk_dashboard(
    portfolio: str = "公开模拟组合",
    benchmark: str = "沪深300",
    period: str = "最近3个月",
) -> dict[str, Any]:
    return get_portfolio_risk_dashboard(portfolio=portfolio, benchmark=benchmark, period=period)


@app.post("/api/risk/optimize")
def api_risk_optimize(req: OptimizeRequest) -> dict[str, Any]:
    return optimize_portfolio(method=req.method, max_single_weight=req.max_single_weight)


# ── Slide 6: Automated Trading Command Center ─────────────────────────────────

@app.get("/api/trading/command-center")
def api_trading_center() -> dict[str, Any]:
    return get_execution_command_center()


@app.post("/api/trading/orders")
def api_place_order(req: OrderRequest) -> dict[str, Any]:
    try:
        return place_simulated_order(
            symbol=req.symbol,
            side=req.side,
            quantity=req.quantity,
            order_type=req.order_type,
            price=req.price,
            strategy_name=req.strategy_name,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/trading/strategies/{strategy_id}/toggle")
def api_toggle_strategy(strategy_id: str) -> dict[str, Any]:
    try:
        return toggle_strategy_status(strategy_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/trading/master")
def api_toggle_master(req: MasterToggleRequest) -> dict[str, Any]:
    return toggle_master_auto_trading(enabled=req.enabled, emergency_stop=req.emergency_stop)


# ── Slide 7 & Modules 07/08: Data Foundation, Blueprint & Daily Report ────────

@app.get("/api/data/foundation")
def api_data_foundation() -> dict[str, Any]:
    return get_data_foundation_status()


@app.get("/api/data/providers")
def api_data_providers() -> dict[str, Any]:
    return data_manager.get_cache_stats()


@app.post("/api/data/sync")
def api_sync_real_data(force: bool = Query(default=False)) -> dict[str, Any]:
    targets = ALL_SYMBOLS + ["000300.SH", "SPX.US", "IXIC.US", "000001.SH", "399001.SZ", "399006.SZ"]
    return data_manager.sync_universe_bars(targets, days=320, force_refresh=force)


@app.get("/api/reports/daily")
def api_daily_report() -> dict[str, Any]:
    return generate_daily_report()


# Optional static frontend mount when built (`frontend/dist` or ERGOU_FRONTEND_DIST in packaged desktop app)
import os as _os

_env_dist = _os.getenv("ERGOU_FRONTEND_DIST", "").strip()
_FRONTEND_DIST = Path(_env_dist) if _env_dist else (Path(__file__).resolve().parent.parent.parent / "frontend" / "dist")
if _FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(_FRONTEND_DIST), html=True), name="frontend")
