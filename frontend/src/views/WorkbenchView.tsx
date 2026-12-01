import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart2,
  Compass,
  FolderPlus,
  Home,
  Layers,
  PieChart,
  RefreshCw,
  Shield,
  Star,
  TrendingUp,
} from 'lucide-react';
import { api } from '../api/client';
import { EChartBox } from '../components/EChartBox';
import type { NavTab } from '../components/LayoutShell';

interface WorkbenchViewProps {
  onNavigate: (tab: NavTab) => void;
  onOpenStock: (symbol: string) => void;
}

const PERIODS = ['今日', '近1周', '近1月', '近3月', '近1年', '年初至今'];

export const WorkbenchView: React.FC<WorkbenchViewProps> = ({ onNavigate, onOpenStock }) => {
  const [period, setPeriod] = useState('近1年');
  const [chartTab, setChartTab] = useState<'nav' | 'dd' | 'dist' | 'monthly'>('nav');
  const [rightMarketTab, setRightMarketTab] = useState<'indices' | 'macro'>('indices');
  const [watchTab, setWatchTab] = useState<'watch' | 'holdings'>('watch');
  const [data, setData] = useState<any>(null);
  const [newWsOpen, setNewWsOpen] = useState(false);
  const [wsName, setWsName] = useState('');

  const load = (p = period) => {
    api.workbench(p).then(setData).catch(() => {});
  };

  useEffect(() => {
    load(period);
  }, [period]);

  const navOption = useMemo(() => {
    if (!data?.nav_chart) return {};
    const nc = data.nav_chart;
    if (chartTab === 'dd') {
      return {
        backgroundColor: 'transparent',
        tooltip: { trigger: 'axis', backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
        grid: { left: 46, right: 20, top: 24, bottom: 26 },
        xAxis: { type: 'category', data: nc.dates, axisLine: { lineStyle: { color: '#24344f' } }, axisLabel: { color: '#7c8da8', fontSize: 10 } },
        yAxis: { type: 'value', axisLabel: { color: '#7c8da8', fontSize: 10, formatter: '{value}%' }, splitLine: { lineStyle: { color: '#172338' } } },
        series: [{
          name: '区间回撤',
          type: 'line',
          data: nc.drawdown,
          showSymbol: false,
          lineStyle: { color: '#ef4444', width: 1.8 },
          areaStyle: { color: 'rgba(239,68,68,0.22)' },
        }],
      };
    }
    if (chartTab === 'dist') {
      return {
        backgroundColor: 'transparent',
        tooltip: { trigger: 'axis', backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
        grid: { left: 42, right: 20, top: 24, bottom: 26 },
        xAxis: { type: 'category', data: ['-2.0%', '-1.5%', '-1.0%', '-0.5%', '0.0%', '+0.5%', '+1.0%', '+1.5%', '+2.0%'], axisLabel: { color: '#7c8da8', fontSize: 10 }, axisLine: { lineStyle: { color: '#24344f' } } },
        yAxis: { type: 'value', axisLabel: { color: '#7c8da8', fontSize: 10 }, splitLine: { lineStyle: { color: '#172338' } } },
        series: [{
          name: '日收益频次',
          type: 'bar',
          data: [2, 5, 11, 22, 34, 28, 14, 6, 3],
          itemStyle: { color: '#3b82f6', borderRadius: [3, 3, 0, 0] },
        }],
      };
    }
    if (chartTab === 'monthly') {
      return {
        backgroundColor: 'transparent',
        tooltip: { trigger: 'axis', backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
        grid: { left: 42, right: 20, top: 24, bottom: 26 },
        xAxis: { type: 'category', data: ['23-06', '23-07', '23-08', '23-09', '23-10', '23-11', '23-12', '24-01', '24-02', '24-03', '24-04', '24-05'], axisLabel: { color: '#7c8da8', fontSize: 10 }, axisLine: { lineStyle: { color: '#24344f' } } },
        yAxis: { type: 'value', axisLabel: { color: '#7c8da8', fontSize: 10, formatter: '{value}%' }, splitLine: { lineStyle: { color: '#172338' } } },
        series: [{
          name: '月度收益',
          type: 'bar',
          data: [1.1, 1.8, -0.4, 0.9, 1.7, 2.1, 1.6, -0.9, 2.4, 1.6, 2.1, 1.4].map((v) => ({
            value: v,
            itemStyle: { color: v >= 0 ? '#34d399' : '#f87171', borderRadius: [2, 2, 0, 0] },
          })),
        }],
      };
    }
    const bandDiff = nc.upper_band.map((u: number, idx: number) => Number((u - nc.lower_band[idx]).toFixed(4)));
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      legend: {
        top: 2,
        left: 8,
        textStyle: { color: '#94a3b8', fontSize: 11 },
        data: ['组合净值', '比较基准 (沪深300)'],
      },
      grid: { left: 46, right: 54, top: 32, bottom: 24 },
      xAxis: {
        type: 'category',
        data: nc.dates,
        boundaryGap: false,
        axisLine: { lineStyle: { color: '#24344f' } },
        axisLabel: { color: '#7c8da8', fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        min: 0.93,
        max: 1.06,
        axisLabel: { color: '#7c8da8', fontSize: 10, formatter: (v: number) => v.toFixed(3) },
        splitLine: { lineStyle: { color: '#172338' } },
      },
      series: [
        {
          name: '下轨',
          type: 'line',
          data: nc.lower_band,
          stack: 'band',
          lineStyle: { opacity: 0 },
          symbol: 'none',
          silent: true,
        },
        {
          name: '波动区间 (±1σ)',
          type: 'line',
          data: bandDiff,
          stack: 'band',
          lineStyle: { opacity: 0 },
          areaStyle: { color: 'rgba(59, 130, 246, 0.16)' },
          symbol: 'none',
          silent: true,
        },
        {
          name: '组合净值',
          type: 'line',
          data: nc.nav,
          showSymbol: false,
          smooth: 0.25,
          lineStyle: { color: '#3b82f6', width: 2.2 },
          endLabel: {
            show: true,
            formatter: '{c}',
            backgroundColor: '#2563eb',
            color: '#fff',
            padding: [2, 6],
            borderRadius: 3,
            fontSize: 10,
          },
        },
        {
          name: '比较基准 (沪深300)',
          type: 'line',
          data: nc.benchmark,
          showSymbol: false,
          smooth: 0.25,
          lineStyle: { color: '#94a3b8', width: 1.4 },
          endLabel: {
            show: true,
            formatter: '{c}',
            backgroundColor: '#334155',
            color: '#cbd5e1',
            padding: [2, 6],
            borderRadius: 3,
            fontSize: 10,
          },
        },
      ],
    };
  }, [data, chartTab]);

  const riskContribOption = useMemo(() => {
    if (!data?.risk_contribution) return {};
    const items = [...data.risk_contribution].reverse();
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      legend: { top: 0, textStyle: { color: '#94a3b8', fontSize: 10 }, itemWidth: 10, itemHeight: 8 },
      grid: { left: 66, right: 28, top: 26, bottom: 22 },
      xAxis: { type: 'value', axisLabel: { color: '#7c8da8', fontSize: 10, formatter: '{value}%' }, splitLine: { lineStyle: { color: '#172338' } } },
      yAxis: { type: 'category', data: items.map((x: any) => x.code), axisLabel: { color: '#cbd5e1', fontSize: 10 }, axisLine: { lineStyle: { color: '#24344f' } } },
      series: [
        { name: '持仓权重', type: 'bar', data: items.map((x: any) => x.weight), barMaxWidth: 10, itemStyle: { color: '#64748b', borderRadius: [0, 2, 2, 0] } },
        { name: '组合方差贡献', type: 'bar', data: items.map((x: any) => x.variance_contrib), barMaxWidth: 10, itemStyle: { color: '#3b82f6', borderRadius: [0, 2, 2, 0] } },
      ],
    };
  }, [data]);

  const attrOption = useMemo(() => {
    if (!data?.return_attribution) return {};
    const items = [...data.return_attribution.items].reverse();
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      grid: { left: 64, right: 38, top: 10, bottom: 18 },
      xAxis: { type: 'value', axisLabel: { show: false }, splitLine: { lineStyle: { color: '#172338' } } },
      yAxis: { type: 'category', data: items.map((x: any) => x.label), axisLabel: { color: '#cbd5e1', fontSize: 11 }, axisLine: { show: false }, axisTick: { show: false } },
      series: [{
        type: 'bar',
        barWidth: 12,
        data: items.map((x: any) => ({
          value: x.value,
          itemStyle: { color: x.value >= 0 ? '#34d399' : '#f87171', borderRadius: 2 },
          label: { show: true, position: x.value >= 0 ? 'right' : 'left', formatter: `${x.value >= 0 ? '+' : ''}${x.value.toFixed(2)}%`, color: x.value >= 0 ? '#34d399' : '#f87171', fontSize: 10 },
        })),
      }],
    };
  }, [data]);

  const handleCreateWorkspace = async () => {
    if (!wsName.trim()) return;
    await api.createWorkspace({ name: wsName.trim(), category: '自定义工作区', description: '用户自定义量化研究视图' });
    setWsName('');
    setNewWsOpen(false);
    load();
  };

  if (!data) {
    return <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">正在加载投资工作台数据...</div>;
  }

  const kpis = data.kpis;

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Left Sidebar (Matching Slide 1) */}
      <aside className="w-44 shrink-0 bg-[#0c1322] border-r border-[#1a263c] flex flex-col justify-between p-2.5 select-none">
        <div className="space-y-1">
          {[
            { label: '投资工作台', icon: Home, active: true, tab: 'workbench' as NavTab },
            { label: '市场总览', icon: Compass, active: false, tab: 'market' as NavTab },
            { label: '资产驾驶舱', icon: PieChart, active: false, tab: 'smart' as NavTab },
            { label: '组合分析', icon: Layers, active: false, tab: 'risk' as NavTab },
            { label: '策略监控', icon: TrendingUp, active: false, tab: 'research' as NavTab },
            { label: '风险归因', icon: Shield, active: false, tab: 'risk' as NavTab },
            { label: '交易与执行', icon: Activity, active: false, tab: 'trading' as NavTab },
            { label: '研究看板', icon: BarChart2, active: false, tab: 'stock' as NavTab },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                onClick={() => onNavigate(item.tab)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-[12.5px] transition cursor-pointer ${
                  item.active
                    ? 'bg-[#1b3563] text-white font-medium border border-blue-500/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-[#131e33]'
                }`}
              >
                <Icon className={`w-4 h-4 ${item.active ? 'text-blue-400' : 'text-slate-500'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-4 pb-1 px-2 text-[11px] font-medium text-slate-500">我的工作区</div>
          <div className="space-y-0.5">
            {(data.workspaces || []).map((ws: any) => (
              <button
                key={ws.id}
                onClick={() => onNavigate(ws.category.includes('智能') ? 'smart' : 'research')}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-[12px] text-slate-300 hover:bg-[#131e33] hover:text-white transition truncate cursor-pointer"
              >
                <Star className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="truncate">{ws.name}</span>
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => setNewWsOpen(true)}
          className="w-full flex items-center justify-center gap-1.5 py-2 rounded-md border border-[#223454] bg-[#101a2e] hover:bg-[#182847] text-xs text-slate-300 transition cursor-pointer"
        >
          <FolderPlus className="w-3.5 h-3.5 text-blue-400" />
          新建工作区
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 overflow-y-auto p-3 grid grid-cols-12 gap-3">
        {/* Left & Center 9 Columns */}
        <div className="col-span-12 xl:col-span-9 flex flex-col gap-3 min-w-0">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <h1 className="text-[17px] font-semibold text-white">投资工作台</h1>
              <span className="text-xs text-slate-400 border-l border-[#22324d] pl-3">概览</span>
              <span className="text-[11px] text-slate-500 tabular-nums">数据更新: {data.updated_at}</span>
              <button onClick={() => load()} className="text-slate-400 hover:text-blue-400 cursor-pointer" title="刷新数据">
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center bg-[#0e1628] border border-[#1d2b44] rounded-md p-0.5 text-[11px]">
              {PERIODS.map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-2.5 py-1 rounded transition cursor-pointer ${
                    period === p ? 'bg-blue-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* 7-KPI Summary Strip (Matching Slide 1) */}
          <div className="eq-card p-3.5 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 tabular-nums">
            <div className="col-span-2 lg:col-span-2 border-r border-[#1c2940] pr-3">
              <div className="text-[11px] text-slate-400">组合总资产 (CNY)</div>
              <div className="text-2xl font-bold text-white tracking-tight mt-0.5">
                {kpis.total_assets_cny.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                ≈ CNY {kpis.cny_portion.toLocaleString('zh-CN', { minimumFractionDigits: 2 })} + USD{' '}
                {kpis.usd_portion.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
            </div>
            <div className="border-r border-[#1c2940] pr-2">
              <div className="text-[11px] text-slate-400">累计收益</div>
              <div className={`text-xl font-bold mt-0.5 ${kpis.cum_return_pct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {kpis.cum_return_pct >= 0 ? '+' : ''}{kpis.cum_return_pct.toFixed(2)}%
              </div>
              <div className="text-[11px] text-emerald-400/80">
                {kpis.cum_pnl_cny >= 0 ? '+' : ''}{kpis.cum_pnl_cny.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
              </div>
            </div>
            <div className="border-r border-[#1c2940] pr-2">
              <div className="text-[11px] text-slate-400">年化收益</div>
              <div className="text-lg font-bold text-white mt-1">+{kpis.annual_return_pct.toFixed(2)}%</div>
            </div>
            <div className="border-r border-[#1c2940] pr-2">
              <div className="text-[11px] text-slate-400">年化波动</div>
              <div className="text-lg font-bold text-white mt-1">{kpis.annual_vol_pct.toFixed(2)}%</div>
            </div>
            <div className="border-r border-[#1c2940] pr-2">
              <div className="text-[11px] text-slate-400">最大回撤</div>
              <div className="text-lg font-bold text-white mt-1">{kpis.max_drawdown_pct.toFixed(2)}%</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">夏普 / Beta</div>
              <div className="text-lg font-bold text-white mt-1">
                {kpis.sharpe.toFixed(2)} <span className="text-xs text-slate-400 font-normal">/ {kpis.beta}</span>
              </div>
            </div>
          </div>

          {/* Center Row: NAV Chart + Risk Indicators Card */}
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-12 lg:col-span-9 eq-card overflow-hidden">
              <div className="eq-card-header">
                <div className="flex items-center gap-4 text-xs">
                  {[
                    { id: 'nav', label: '组合净值走势' },
                    { id: 'dd', label: '收益回撤' },
                    { id: 'dist', label: '收益分布' },
                    { id: 'monthly', label: '月度收益' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setChartTab(t.id as any)}
                      className={`pb-1 -mb-2.5 border-b-2 transition cursor-pointer ${
                        chartTab === t.id
                          ? 'border-blue-500 text-white font-medium'
                          : 'border-transparent text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <button onClick={() => onNavigate('risk')} className="text-[11px] text-blue-400 hover:underline cursor-pointer">
                  深入归因 →
                </button>
              </div>
              <div className="p-2">
                <EChartBox option={navOption} height={240} />
              </div>
            </div>

            <div className="col-span-12 lg:col-span-3 eq-card flex flex-col">
              <div className="eq-card-header">
                <span className="text-xs font-semibold text-white">风险指标</span>
                <button onClick={() => onNavigate('risk')} className="text-[11px] text-slate-400 hover:text-white cursor-pointer">
                  详情 ›
                </button>
              </div>
              <div className="p-3 flex-1 flex flex-col justify-between text-xs tabular-nums">
                {data.risk_metrics.map((m: any) => (
                  <div key={m.label} className="flex items-center justify-between py-1 border-b border-[#172338] last:border-0">
                    <span className="text-slate-400">{m.label}</span>
                    <span className="text-slate-100 font-medium">{m.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom Row: Top Holdings + Risk Contribution + Return Attribution */}
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-12 lg:col-span-5 eq-card overflow-hidden">
              <div className="eq-card-header">
                <span className="text-xs font-semibold text-white">组合持仓 (前10)</span>
                <button onClick={() => onNavigate('trading')} className="text-[11px] text-slate-400 hover:text-white cursor-pointer">
                  全部 ›
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11.5px] tabular-nums">
                  <thead>
                    <tr className="text-slate-400 border-b border-[#1a273e]">
                      <th className="text-left py-2 px-3 font-medium">代码</th>
                      <th className="text-left py-2 px-1 font-medium">名称</th>
                      <th className="text-right py-2 px-2 font-medium">权重</th>
                      <th className="text-right py-2 px-2 font-medium">收益率</th>
                      <th className="text-right py-2 px-3 font-medium">风险贡献</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.snapshot.holdings.slice(0, 9).map((h: any) => (
                      <tr
                        key={h.symbol}
                        onClick={() => onOpenStock(h.symbol)}
                        className="border-b border-[#152034] hover:bg-[#16233a] cursor-pointer transition"
                      >
                        <td className="py-1.5 px-3 font-mono text-blue-300">{h.symbol.split('.')[0]}</td>
                        <td className="py-1.5 px-1 text-slate-200 truncate max-w-[90px]">{h.name}</td>
                        <td className="py-1.5 px-2 text-right text-slate-300">{h.weight_pct.toFixed(1)}%</td>
                        <td className={`py-1.5 px-2 text-right font-medium ${h.return_pct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {h.return_pct >= 0 ? '+' : ''}{h.return_pct.toFixed(2)}%
                        </td>
                        <td className="py-1.5 px-3 text-right text-slate-300">{h.risk_share_pct.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="col-span-12 md:col-span-6 lg:col-span-4 eq-card overflow-hidden">
              <div className="eq-card-header">
                <span className="text-xs font-semibold text-white">风险贡献分析</span>
                <button onClick={() => onNavigate('risk')} className="text-[11px] text-slate-400 hover:text-white cursor-pointer">
                  ›
                </button>
              </div>
              <div className="p-2">
                <EChartBox option={riskContribOption} height={225} />
              </div>
            </div>

            <div className="col-span-12 md:col-span-6 lg:col-span-3 eq-card overflow-hidden flex flex-col">
              <div className="eq-card-header">
                <span className="text-xs font-semibold text-white">收益归因 (近1月)</span>
                <button onClick={() => onNavigate('risk')} className="text-[11px] text-slate-400 hover:text-white cursor-pointer">
                  ›
                </button>
              </div>
              <div className="p-2 flex-1">
                <EChartBox option={attrOption} height={185} />
              </div>
              <div className="px-3 py-2 border-t border-[#1b2942] flex items-center justify-between text-xs tabular-nums">
                <span className="text-slate-400 font-medium">合计</span>
                <span className="text-emerald-400 font-bold text-sm">
                  +{data.return_attribution.total.toFixed(2)}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right 3 Columns: Market Overview + Industry Heatmap + Watchlist */}
        <div className="col-span-12 xl:col-span-3 flex flex-col gap-3 min-w-0">
          {/* Market Overview / Macro Calendar */}
          <div className="eq-card overflow-hidden">
            <div className="eq-card-header">
              <div className="flex items-center gap-3 text-xs">
                <button
                  onClick={() => setRightMarketTab('indices')}
                  className={`pb-1 -mb-2.5 border-b-2 cursor-pointer ${
                    rightMarketTab === 'indices' ? 'border-blue-500 text-white font-semibold' : 'border-transparent text-slate-400'
                  }`}
                >
                  市场概览
                </button>
                <button
                  onClick={() => setRightMarketTab('macro')}
                  className={`pb-1 -mb-2.5 border-b-2 cursor-pointer ${
                    rightMarketTab === 'macro' ? 'border-blue-500 text-white font-semibold' : 'border-transparent text-slate-400'
                  }`}
                >
                  宏观日历
                </button>
              </div>
            </div>
            {rightMarketTab === 'indices' ? (
              <table className="w-full text-[11.5px] tabular-nums">
                <thead>
                  <tr className="text-slate-500 border-b border-[#19263d]">
                    <th className="text-left py-1.5 px-3 font-normal">指数</th>
                    <th className="text-right py-1.5 px-2 font-normal">最新</th>
                    <th className="text-right py-1.5 px-2 font-normal">涨跌</th>
                    <th className="text-right py-1.5 px-3 font-normal">涨跌幅</th>
                  </tr>
                </thead>
                <tbody>
                  {data.market_indices.map((idx: any) => {
                    const pos = idx.change_pct >= 0;
                    return (
                      <tr key={idx.code} className="border-b border-[#152034] last:border-0 hover:bg-[#152238]">
                        <td className="py-1.5 px-3 text-slate-200">{idx.name}</td>
                        <td className="py-1.5 px-2 text-right text-slate-100">{idx.last.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td className={`py-1.5 px-2 text-right ${pos ? 'text-emerald-400' : 'text-red-400'}`}>
                          {pos ? '+' : ''}{idx.change.toFixed(2)}
                        </td>
                        <td className={`py-1.5 px-3 text-right font-medium ${pos ? 'text-emerald-400' : 'text-red-400'}`}>
                          {pos ? '+' : ''}{idx.change_pct.toFixed(2)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div className="p-2.5 space-y-2 text-[11.5px]">
                {data.macro_calendar.map((m: any, i: number) => (
                  <div key={i} className="p-2 rounded bg-[#0d1526] border border-[#1b2942]">
                    <div className="flex justify-between text-slate-400 text-[10px]">
                      <span>{m.date} · {m.region}</span>
                      <span className="text-amber-400">影响: {m.impact}</span>
                    </div>
                    <div className="text-slate-200 font-medium mt-0.5">{m.event}</div>
                    <div className="text-[10.5px] text-slate-400 mt-0.5 tabular-nums">
                      预期 {m.forecast} · 前值 {m.previous}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Industry Heatmap Compact (A股) */}
          <div className="eq-card overflow-hidden">
            <div className="eq-card-header">
              <span className="text-xs font-semibold text-white">行业热力图 (A股, 日涨跌幅)</span>
              <button onClick={() => onNavigate('market')} className="text-[11px] text-blue-400 hover:underline cursor-pointer">
                全屏 ›
              </button>
            </div>
            <div className="p-2.5 grid grid-cols-3 gap-1.5 tabular-nums">
              {data.compact_a_tiles.map((t: any) => {
                const up = t.change_pct >= 0;
                return (
                  <button
                    key={t.sector}
                    onClick={() => onNavigate('market')}
                    className={`rounded-md py-3.5 px-2 text-center transition hover:brightness-110 cursor-pointer ${
                      up
                        ? t.change_pct > 1.0
                          ? 'bg-emerald-700/80 border border-emerald-500/40'
                          : 'bg-emerald-800/65 border border-emerald-600/35'
                        : 'bg-rose-900/70 border border-rose-600/40'
                    }`}
                  >
                    <div className="text-xs font-medium text-white">{t.sector}</div>
                    <div className="text-[11.5px] font-semibold mt-0.5 text-white/95">
                      {up ? '+' : ''}{t.change_pct.toFixed(2)}%
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Watchlist / Portfolio Holdings */}
          <div className="eq-card overflow-hidden flex-1">
            <div className="eq-card-header">
              <span className="text-xs font-semibold text-white">重点关注</span>
              <div className="flex gap-2 text-[11px]">
                <button
                  onClick={() => setWatchTab('watch')}
                  className={`cursor-pointer ${watchTab === 'watch' ? 'text-blue-400 font-medium' : 'text-slate-400'}`}
                >
                  自选股
                </button>
                <button
                  onClick={() => setWatchTab('holdings')}
                  className={`cursor-pointer ${watchTab === 'holdings' ? 'text-blue-400 font-medium' : 'text-slate-400'}`}
                >
                  组合持仓
                </button>
              </div>
            </div>
            <table className="w-full text-[11.5px] tabular-nums">
              <thead>
                <tr className="text-slate-500 border-b border-[#19263d]">
                  <th className="text-left py-1.5 px-3 font-normal">代码</th>
                  <th className="text-left py-1.5 px-1 font-normal">名称</th>
                  <th className="text-right py-1.5 px-2 font-normal">最新</th>
                  <th className="text-right py-1.5 px-3 font-normal">涨跌幅</th>
                </tr>
              </thead>
              <tbody>
                {(watchTab === 'watch' ? data.watchlist : data.snapshot.holdings).slice(0, 6).map((item: any) => {
                  const price = item.price ?? item.last_price;
                  const pct = item.change_pct ?? item.daily_pct;
                  const up = pct >= 0;
                  return (
                    <tr
                      key={item.symbol}
                      onClick={() => onOpenStock(item.symbol)}
                      className="border-b border-[#152034] last:border-0 hover:bg-[#16233a] cursor-pointer transition"
                    >
                      <td className="py-2 px-3 font-mono font-medium text-blue-300">{item.short_code || item.symbol.split('.')[0]}</td>
                      <td className="py-2 px-1 text-slate-200 truncate max-w-[90px]">{item.name}</td>
                      <td className="py-2 px-2 text-right text-slate-100">{price.toFixed(2)}</td>
                      <td className={`py-2 px-3 text-right font-medium ${up ? 'text-emerald-400' : 'text-red-400'}`}>
                        {up ? '+' : ''}{pct.toFixed(2)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create Workspace Modal */}
      {newWsOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center" onClick={() => setNewWsOpen(false)}>
          <div className="w-96 eq-card p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold text-white">新建研究工作区</h3>
            <input
              autoFocus
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder="例如：AI 算力链动量研究"
              className="w-full px-3 py-2 rounded-md bg-[#0b1220] border border-[#243656] text-sm text-white focus:outline-none focus:border-blue-500"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setNewWsOpen(false)} className="px-3 py-1.5 text-xs rounded bg-[#182338] text-slate-300 cursor-pointer">
                取消
              </button>
              <button onClick={handleCreateWorkspace} className="px-3 py-1.5 text-xs rounded bg-blue-600 text-white font-medium cursor-pointer">
                创建
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
