# ERGOU QUANT · 二狗量化实验室 V1.0 (复刻开源版)

> 智能投资 + 专业研究双模式 · 美股与 A 股全市场研究 · Alpha 因子实验室 · 策略与经济回测 · 机构级组合风险归因 · 自动化模拟交易指挥中心

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%2B%20NumPy-009688)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/Frontend-React%2019%20%2B%20TypeScript%20%2B%20ECharts-3b82f6)](https://react.dev/)
[![Modules](https://img.shields.io/badge/Architecture-8%20Modules%20%C2%B7%2075%20Features-10b981)](#八大专业模块与-75-项核心功能)

---

## 核心定位与架构

本项目完整复刻 **ERGOU QUANT（二狗量化实验室 V1.0）** 的暗色机构级量化工作台界面与统一金融计算引擎，围绕 **J1–J7 持续投资闭环**（发现机会 → 深入研究 → 形成策略 → 验证价值 → 投资决策 → 自动执行 → 学习进化），提供面向普通投资者的 **智能投资模式** 与面向专业量化研究者的 **专业投资模式**。

### 六大核心竞争力
1. **可信金融数据与研究体系**：中美港三市场统一证券身份、财务与估值数据、多周期技术指标计算。
2. **长短线 Alpha 实验室**：内置 148 登记因子体系、截面 IC / Rank IC / IC_IR、多周期因子衰减、五分组多空净值、样本外验证与自定义因子表达式沙盒。
3. **专业策略与真实经济回测**：支持 VQM 多因子、单因子增强与 **自然语言策略解析**，计入双边佣金/滑点/印花税，输出 95% 置信区间净值、12 月份收益热力图、滚动夏普与水下回撤曲线。
4. **机构级组合与风险决策**：7×7 风格因子相关性矩阵、标准化因子暴露 Z-Score、Brinson 收益归因、VaR/CVaR、风险预算监控、Markowitz/风险平价优化与 5 大历史情景压力测试。
5. **美股与 A 股共享研究基建**：一套统一金融引擎同时贯通 CNY / USD 双币账户、汇率换算与多市场交易日历。
6. **自动化交易与持续执行**：实时策略运行卡片与启停开关、模拟盘限价/市价/条件单撮合结算、调仓计划审批、风控限额监控、一键 **紧急停单** 与系统健康度遥测。

---

## 八大专业模块与 75 项核心功能

| 模块 | 模块名称 | 核心功能覆盖 |
| :--- | :--- | :--- |
| **01** | **全市场投资研究** | 市场总览、行业热力图、行业轮动、股票筛选、个股研究、专业 K 线（MA/BOLL/VOL/MACD/RSI）、企业财报、估值分析、历史动态名单 |
| **02** | **Alpha 研究实验室** | 长线因子、短线因子、自定义因子公式沙盒、因子组合、IC 分析、因子衰减、相关性、五分组收益、跨期实验、样本外验证 |
| **03** | **策略与经济回测** | 自主策略、自然语言策略、多因子策略、多策略组合、历史回测、交易成本、含息基准、策略比较（支持 CSV 导出）、收益风险分析 |
| **04** | **智能投资决策** | 投资目标、全市场推荐、证券选择理由（正证与反证）、资金配置、持有期限、投资计划、五维投资体检、AI 投资助手、策略健康度、调仓建议 |
| **05** | **组合与风险管理** | 组合优化（风险平价/最大夏普/最小方差）、仓位管理、风险预算、集中度控制、压力测试、行业风险、风险贡献、收益归因、退出规则 |
| **06** | **自动化投资与交易** | 市场监控、自动信号、审批授权、自动模拟、委托管理、成交管理、资金结算、异常恢复、紧急停单、策略迭代 |
| **07** | **双市场共享金融底座** | 金融数据、证券身份、财务时点、公司行动、交易日历、双币账户、汇率管理、统一账本、数据权限 |
| **08** | **专业产品与运营体系** | 资产驾驶舱、投资日报（一键生成/导出 Markdown）、绩效报告、研究档案、后台运行、预约调度、首次使用引导、设置帮助、安装升级 |

---

## 快速启动

### 方式一：Windows 一键启动（推荐）
```powershell
.\start.ps1
```
启动后访问：`http://127.0.0.1:8000`（生产整合模式）或开发模式 `http://localhost:5173`。

### 方式二：分步启动前后端

#### 1. 启动后端（FastAPI + SQLite + NumPy）
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

#### 2. 启动前端（React 19 + TypeScript + Vite + ECharts）
```bash
cd frontend
npm install
npm run dev
```
打开浏览器访问 `http://localhost:5173`，支持 `⌘K` / `Ctrl+K` 全局证券与因子快捷搜索。

### 运行后端测试
```bash
cd backend
pytest -v
```

---

## 目录结构

```text
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI 主入口与全部 REST API
│   │   ├── database.py              # SQLite 双币账本、持仓、委托、工作区持久化
│   │   ├── config.py                # 平台常量、汇率与研究池统计配置
│   │   └── engine/
│   │       ├── market_data.py       # 双市场行情、多周期 K 线指标、热力图与筛选器
│   │       ├── alpha_engine.py      # 148 因子目录、IC 衰减、五分组与自定义公式引擎
│   │       ├── backtest_engine.py   # 多策略经济回测与自然语言策略解析器
│   │       ├── portfolio_risk.py    # 风险归因、7x7 相关性矩阵、压力测试与组合优化
│   │       ├── smart_advisor.py     # 智能投资方案（正反证）、五维体检与 AI 助手
│   │       ├── execution_engine.py  # 自动化模拟交易撮合、策略总控与风控限额
│   │       └── blueprint.py         # V1 全景审计蓝图与每日投资日报生成器
│   ├── tests/test_api.py            # 全模块自动化测试套件
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/              # LayoutShell 暗色工作台壳层、EChartBox 自适应图表
│   │   ├── api/client.ts            # 强类型前后端 API 客户端
│   │   └── views/
│   │       ├── WorkbenchView.tsx        # 投资工作台
│   │       ├── MarketHeatmapView.tsx    # 全市场行业热力图与筛选器
│   │       ├── StockResearchView.tsx    # 个股多周期专业 K 线与快捷模拟下单
│   │       ├── ResearchBacktestView.tsx # 多策略回测、Alpha 因子实验室与自然语言策略
│   │       ├── PortfolioRiskView.tsx    # 组合风险归因、相关性矩阵与压力测试
│   │       ├── TradingCenterView.tsx    # 自动交易指挥中心与健康监控
│   │       ├── SmartInvestmentView.tsx  # 智能投资决策中心与 AI 投资助手
│   │       └── DataFoundationView.tsx   # V1 产品全景蓝图与双币底座
│   └── package.json
└── start.ps1                        # Windows 一键启动脚本
```

---

## 免责声明

本项目仅供量化研究学习、系统架构参考与模拟交易演示使用，不构成任何投资建议或实盘收益承诺。
