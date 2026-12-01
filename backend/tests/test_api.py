"""End-to-end API & Quant Engine tests for ERGOU QUANT V1.0."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_and_workbench():
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    wb = client.get("/api/workbench?period=近1年")
    assert wb.status_code == 200
    data = wb.json()
    assert data["kpis"]["total_assets_cny"] > 0
    assert len(data["nav_chart"]["dates"]) > 20
    assert len(data["market_indices"]) == 6


def test_market_heatmap_and_kline():
    hm = client.get("/api/market/heatmap?market=美股&period=1日")
    assert hm.status_code == 200
    assert len(hm.json()["sectors"]) >= 5

    kl = client.get("/api/stock/AAPL.US?timeframe=1D")
    assert kl.status_code == 200
    body = kl.json()
    assert body["security"]["short_code"] == "AAPL"
    assert len(body["bars"]) >= 100
    assert "腾讯" in body["data_source"] or "东方财富" in body["data_source"]
    assert body["bars"][-1]["ma20"] is not None
    assert body["bars"][-1]["rsi14"] is not None


def test_alpha_lab_and_custom_factor():
    f = client.get("/api/alpha/factors/quality_roe")
    assert f.status_code == 200
    assert len(f.json()["ic_decay"]) == 5

    c = client.post(
        "/api/alpha/custom",
        json={
            "name": "测试复合因子",
            "expression": "rank(roe) * 0.5 + rank(mom) * 0.3 - rank(vol) * 0.2",
            "market": "中美双市场",
        },
    )
    assert c.status_code == 200
    assert len(c.json()["top_securities"]) == 10


def test_backtest_and_nl_strategy():
    sync = client.post("/api/data/sync")
    assert sync.status_code == 200
    assert sync.json()["synced_symbols"] >= 20
    assert sync.json()["total_bars_loaded"] >= 4000

    bt = client.post("/api/backtest/run", json={"strategy_id": "vqm_multi"})
    assert bt.status_code == 200
    body = bt.json()
    assert "真实前复权历史日线" in body["data_source"]
    assert len(body["dates"]) >= 80
    assert len(body["monthly_heatmap"]) >= 1

    nl = client.post("/api/backtest/nl", json={"prompt": "精选高ROE低估值动量强的美股和A股10只，月度调仓，止损8%"})
    assert nl.status_code == 200
    assert nl.json()["parsed"]["top_n"] == 10
    assert len(nl.json()["backtest"]["strategy_curve"]) >= 80


def test_smart_advisor_and_risk():
    plan = client.post("/api/smart/plan", json={"capital_cny": 300000, "risk_level": "平衡"})
    assert plan.status_code == 200
    assert len(plan.json()["recommendations"]) >= 5
    assert plan.json()["recommendations"][0]["thesis"]
    assert plan.json()["recommendations"][0]["counter_thesis"]

    hc = client.get("/api/smart/health")
    assert hc.status_code == 200
    assert hc.json()["overall_score"] > 50

    risk = client.get("/api/risk/dashboard")
    assert risk.status_code == 200
    assert len(risk.json()["factor_correlation"]["factors"]) == 7

    opt = client.post("/api/risk/optimize", json={"method": "risk_parity"})
    assert opt.status_code == 200
    assert len(opt.json()["allocations"]) > 0


def test_trading_command_center_and_blueprint():
    tc = client.get("/api/trading/command-center")
    assert tc.status_code == 200
    assert tc.json()["strategy_counts"]["total"] == 5

    # Toggle strategy twice so state stays clean
    t1 = client.post("/api/trading/strategies/strat_arb/toggle")
    assert t1.status_code == 200
    t2 = client.post("/api/trading/strategies/strat_arb/toggle")
    assert t2.status_code == 200

    # Place a small simulated buy & sell to verify ledger settlement
    buy = client.post(
        "/api/trading/orders",
        json={"symbol": "AAPL.US", "side": "BUY", "quantity": 1, "order_type": "LIMIT", "price": 189.98},
    )
    assert buy.status_code == 200
    assert buy.json()["status"] == "FILLED"

    sell = client.post(
        "/api/trading/orders",
        json={"symbol": "AAPL.US", "side": "SELL", "quantity": 1, "order_type": "LIMIT", "price": 189.98},
    )
    assert sell.status_code == 200

    # Verify blueprint has all 8 modules & exact 75 core features
    df = client.get("/api/data/foundation")
    assert df.status_code == 200
    modules = df.json()["panorama"]["eight_modules"]
    assert len(modules) == 8
    total_features = sum(len(m["features"]) for m in modules)
    assert total_features == 75

    rep = client.get("/api/reports/daily")
    assert rep.status_code == 200
    assert "二狗量化实验室" in rep.json()["markdown"]
