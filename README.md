# ERGOU QUANT · 二狗量化实验室 V1.0 (桌面客户端 · 真实行情版)

> **Electron 原生桌面客户端 + 本地 Python 量化引擎** · 智能投资 + 专业研究双模式 · 美股/A股/港股真实行情与前复权历史日线 · 真实历史回测与 Alpha 因子实验室 · 机构级风控归因 · 自动化模拟交易指挥中心

[![Desktop](https://img.shields.io/badge/Desktop-Electron%20Frameless%20App-2563eb)](https://www.electronjs.org/)
[![Backend](https://img.shields.io/badge/Engine-FastAPI%20%2B%20NumPy%20%2B%20SQLite-009688)](https://fastapi.tiangolo.com/)
[![Data](https://img.shields.io/badge/Data-Real%20Market%20Failover%20Provider-10b981)](#真实多数据源与故障切换架构)

---

## 核心特性

### 1. 原生桌面客户端体验（Electron + 本地托管 Python 引擎）
- **无边框暗色机构级窗口**：顶部可拖拽标题栏 + 原生 `— □ ×` 窗口控制按钮（对齐原版桌面终端视觉）。
- **零手动配置引擎托管**：打开桌面客户端时自动拉起本地 Python FastAPI 统一金融引擎，退出时自动回收进程。
- **系统托盘后台运行**：支持最小化至 Windows 系统托盘持续监控策略与风控限额，支持 `electron-builder` 一键打包 `.exe` 安装包。

### 2. 真实多数据源与故障切换架构（参考 `ZhuLinsen/daily_stock_analysis`）
位于 `backend/app/data_provider/`，采用 **优先级多源 Failover + 本地 SQLite 日线缓存库**：
- **主数据源（零配置免费）**：腾讯财经实时行情与前复权历史日线（支持 **A 股 / 美股 NASDAQ & NYSE / 港股 / 中美 6 大指数**，秒级批量拉取实时价格、涨跌幅、PE/PB/市值、买卖一档盘口与 320+ 交易日前复权日线）。
- **灾备数据源（自动切换）**：东方财富 Push2 前复权历史日线接口。
- **本地 SQLite 持久化**：自动缓存全部真实日线至 `daily_bars` 表，界面底部与数据中心支持 **一键同步最新真实行情**。
- **专业/正式机构数据源预留适配器**：支持检测并接入 **同花顺 iFinD (`iFinDPy`)**、**券商迅投 miniQMT (`xtquant`)**、**Tushare Pro (`TUSHARE_TOKEN`)**、**EODHD (`EODHD_API_KEY`)** 以及 **AKShare / yfinance**。

### 3. 真实定量计算引擎（告别假曲线）
- **真实专业 K 线**：全部使用真实前复权日线（并支持真实重采样为周线/月线），实时计算 MA20/60/120、BOLL(20,2)、MACD(12,26,9)、RSI(14) 与真实历史波动率。
- **真实历史日线经济回测**：基于真实日线价格矩阵逐日 Walk-Forward 调仓（严格防未来函数），计入双边佣金、滑点与成本，生成真实净值曲线、95% 置信区间、水下回撤、滚动夏普、年度表与 12 月份真实收益热力图；支持 **自然语言策略解析回测**。
- **真实 Alpha 因子实验室**：在真实历史日线面板上直接计算截面 **Spearman Rank IC、IC_IR、t 值、1D/5D/10D/20D/60D 多周期衰减曲线、五分组 (Q1–Q5) 真实多空净值**，以及安全的自定义因子表达式沙盒。
- **真实协方差风控与组合优化**：基于持仓真实历史收益率协方差矩阵计算真实 **VaR(95%)、CVaR(95%)、Beta、跟踪误差、信息比率、欧拉方差风险贡献** 与 Markowitz / 风险平价优化。

---

## 八大专业模块与 75 项核心功能

| 模块 | 模块名称 | 核心能力 |
| :--- | :--- | :--- |
| **01** | **全市场投资研究** | 市场总览、行业热力图、行业轮动、多维股票筛选、个股研究、四联同步专业 K 线、财务估值与动态研究池 |
| **02** | **Alpha 研究实验室** | 长短线因子库、自定义公式沙盒、真实 IC/IR、多周期衰减、相关性、五分组多空收益与样本外验证 |
| **03** | **策略与经济回测** | 多因子 VQM、单因子增强、自然语言策略解析、真实历史日线回测、交易成本、含息基准与策略 CSV 导出 |
| **04** | **智能投资决策** | 本金/风险/期限配置、全市场推荐、**选择理由（正证）与风险提示（反证）**、五维投资体检、AI 投资助手与调仓建议 |
| **05** | **组合与风险管理** | 风险平价/最大夏普优化、仓位与风险预算、集中度控制、5 大历史情景压力测试、方差风险贡献、归因与合规监控 |
| **06** | **自动化投资与交易** | 实时策略运行卡片与启停、模拟盘限价/市价撮合、调仓计划审批、双币资金结算、风控限额监控与一键紧急停单 |
| **07** | **双市场共享金融底座** | 多源真实行情采集、SQLite 日线库、中美港交易日历、CNY/USD 双币统一账本与汇率管理 |
| **08** | **专业产品与运营体系** | 资产驾驶舱、一键生成导出 Markdown 投资日报、研究笔记档案、系统托盘后台运行与 V1 全景审计蓝图 |

---

## 快速启动桌面客户端

### 方式一：一键启动 Electron 桌面 App（Windows 推荐）
```powershell
.\launch-desktop.ps1
```
首次运行如未安装依赖，请先执行一次：
```powershell
# 1. 安装后端 Python 依赖
cd backend
python -m venv --system-site-packages .venv
.\.venv\Scripts\pip install -i https://pypi.tuna.tsinghua.edu.cn/simple -r requirements.txt

# 2. 构建前端界面
cd ..\frontend
npm install --registry=https://registry.npmmirror.com
npm run build

# 3. 安装 Electron 桌面运行时（国内镜像加速）
cd ..\desktop
$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
npm install --registry=https://registry.npmmirror.com
npm start
```

### 方式二：打包 Windows `.exe` 安装程序
```powershell
cd desktop
$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"
npm run dist
```
打包产物生成在 `desktop/release/` 目录。

### 运行全套真实数据后端测试
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

---

## 目录结构

```text
├── desktop/                         # Electron 原生桌面客户端
│   ├── main.js                      # 无边框窗口、系统托盘与 Python 引擎自动托管
│   ├── preload.js                   # 安全上下文桥接（窗口控制 IPC）
│   └── package.json                 # Electron 与 Windows NSIS .exe 打包配置
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI 主入口与全部 REST API
│   │   ├── database.py              # SQLite 双币账本、持仓、委托、工作区与日线库
│   │   ├── data_provider/           # 多数据源 Failover 采集层
│   │   │   ├── tencent_fetcher.py   # 腾讯财经实时报价 + 前复权日线 + 分时
│   │   │   ├── eastmoney_fetcher.py # 东方财富历史日线自动容灾源
│   │   │   ├── pro_adapters.py      # 同花顺 iFinD / 迅投 QMT / Tushare / EODHD 检测与适配
│   │   │   └── manager.py           # 优先级路由、并发同步与 SQLite 持久化缓存
│   │   └── engine/                  # 真实量化计算引擎（K线/回测/Alpha/风控/智能决策/模拟交易）
│   └── tests/test_api.py            # 全模块真实数据自动化测试套件
├── frontend/                        # React 19 + TypeScript + Tailwind v4 + ECharts 界面
├── launch-desktop.ps1               # Windows 一键启动原生桌面 App
└── start.ps1                        # 纯本地服务模式启动脚本
```

---

## 免责声明

本项目仅供量化研究学习、软件架构实践与模拟交易演示使用，不构成任何投资建议或收益承诺。
