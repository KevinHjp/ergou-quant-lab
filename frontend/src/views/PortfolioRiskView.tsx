import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Flame,
  Gauge,
  PieChart,
  RefreshCw,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { api } from '../api/client';
import { EChartBox } from '../components/EChartBox';

export const PortfolioRiskView: React.FC = () => {
  const [section, setSection] = useState<'overview' | 'stress' | 'optimize' | 'compliance'>('overview');
  const [allocTab, setAllocTab] = useState<'asset' | 'sector'>('asset');
  const [data, setData] = useState<any>(null);
  const [optMethod, setOptMethod] = useState<'risk_parity' | 'max_sharpe' | 'min_variance'>('risk_parity');
  const [optResult, setOptResult] = useState<any>(null);

  const load = () => {
    api.riskDashboard().then(setData).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (section === 'optimize') {
      api.optimizePortfolio(optMethod).then(setOptResult).catch(() => {});
    }
  }, [section, optMethod]);

  const donutOption = useMemo(() => {
    if (!data) return {};
    const list = allocTab === 'asset' ? data.asset_allocation : data.sector_allocation;
    const palette = ['#2b7fff', '#60a5fa', '#38bdf8', '#818cf8', '#64748b', '#94a3b8'];
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'item', formatter: '{b}: {c}%', backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      series: [{
        type: 'pie',
        radius: ['58%', '82%'],
        center: ['50%', '50%'],
        label: { show: false },
        data: list.map((x: any, idx: number) => ({
          name: x.name,
          value: x.weight,
          itemStyle: { color: x.color || palette[idx % palette.length] },
        })),
      }],
    };
  }, [data, allocTab]);

  const riskContribOption = useMemo(() => {
    if (!data?.security_risk_contrib) return {};
    const items = [...data.security_risk_contrib].reverse();
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      legend: { top: 0, textStyle: { color: '#94a3b8', fontSize: 10 }, itemWidth: 10, itemHeight: 8 },
      grid: { left: 62, right: 24, top: 24, bottom: 20 },
      xAxis: { type: 'value', axisLabel: { color: '#7c8da8', fontSize: 9.5, formatter: '{value}%' }, splitLine: { lineStyle: { color: '#172338' } } },
      yAxis: { type: 'category', data: items.map((x: any) => x.code), axisLabel: { color: '#cbd5e1', fontSize: 10 }, axisLine: { lineStyle: { color: '#24344f' } } },
      series: [
        { name: '持仓权重', type: 'bar', data: items.map((x: any) => x.weight), barMaxWidth: 9, itemStyle: { color: '#64748b', borderRadius: [0, 2, 2, 0] } },
        { name: '组合方差贡献', type: 'bar', data: items.map((x: any) => x.variance_contrib), barMaxWidth: 9, itemStyle: { color: '#3b82f6', borderRadius: [0, 2, 2, 0] } },
      ],
    };
  }, [data]);

  const corrOption = useMemo(() => {
    if (!data?.factor_correlation) return {};
    const { factors, matrix } = data.factor_correlation;
    const cells: [number, number, number][] = [];
    matrix.forEach((row: number[], r: number) => {
      row.forEach((v: number, c: number) => {
        cells.push([c, factors.length - 1 - r, v]);
      });
    });
    return {
      backgroundColor: 'transparent',
      tooltip: {
        position: 'top',
        backgroundColor: '#0f172a',
        borderColor: '#253654',
        textStyle: { color: '#e2e8f0', fontSize: 11 },
        formatter: (p: any) => `${factors[factors.length - 1 - p.value[1]]} × ${factors[p.value[0]]}: ${p.value[2].toFixed(2)}`,
      },
      grid: { left: 46, right: 36, top: 22, bottom: 8 },
      xAxis: { type: 'category', position: 'top', data: factors, axisLabel: { color: '#94a3b8', fontSize: 9.5 }, axisLine: { show: false }, axisTick: { show: false } },
      yAxis: { type: 'category', data: [...factors].reverse(), axisLabel: { color: '#94a3b8', fontSize: 9.5 }, axisLine: { show: false }, axisTick: { show: false } },
      visualMap: {
        min: -1,
        max: 1,
        calculable: false,
        orient: 'vertical',
        right: 0,
        top: 22,
        bottom: 8,
        itemWidth: 8,
        textStyle: { color: '#7c8da8', fontSize: 9 },
        inRange: { color: ['#9f3a47', '#4b2a3b', '#1b273d', '#25539e', '#2563eb'] },
      },
      series: [{
        type: 'heatmap',
        data: cells,
        label: { show: true, fontSize: 9, color: '#e2e8f0', formatter: (p: any) => p.value[2].toFixed(2) },
        itemStyle: { borderColor: '#0e1626', borderWidth: 1 },
      }],
    };
  }, [data]);

  const navDdOption = useMemo(() => {
    if (!data?.nav_drawdown) return {};
    const nd = data.nav_drawdown;
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      legend: { top: 0, textStyle: { color: '#94a3b8', fontSize: 10.5 }, data: ['组合净值', '基准(沪深300)', '回撤(右轴)'] },
      grid: { left: 46, right: 48, top: 28, bottom: 22 },
      xAxis: { type: 'category', data: nd.dates, boundaryGap: false, axisLine: { lineStyle: { color: '#24344f' } }, axisLabel: { color: '#7c8da8', fontSize: 10 } },
      yAxis: [
        { type: 'value', min: 0.988, max: 1.018, axisLabel: { color: '#7c8da8', fontSize: 10, formatter: (v: number) => v.toFixed(3) }, splitLine: { lineStyle: { color: '#172338' } } },
        { type: 'value', min: -1.5, max: 0, axisLabel: { color: '#f87171', fontSize: 10, formatter: '{value}%' }, splitLine: { show: false } },
      ],
      series: [
        { name: '回撤(右轴)', type: 'line', yAxisIndex: 1, data: nd.drawdown, showSymbol: false, lineStyle: { color: 'rgba(248,113,113,0.75)', width: 1.2 }, areaStyle: { color: 'rgba(239,68,68,0.22)' } },
        { name: '组合净值', type: 'line', yAxisIndex: 0, data: nd.nav, showSymbol: false, lineStyle: { color: '#3b82f6', width: 2.2 } },
        { name: '基准(沪深300)', type: 'line', yAxisIndex: 0, data: nd.benchmark, showSymbol: false, lineStyle: { color: '#94a3b8', width: 1.4 } },
      ],
    };
  }, [data]);

  const zScoreOption = useMemo(() => {
    if (!data?.factor_exposures) return {};
    const items = [...data.factor_exposures].reverse();
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      grid: { left: 52, right: 42, top: 8, bottom: 20 },
      xAxis: { type: 'value', min: -2, max: 2, axisLabel: { color: '#7c8da8', fontSize: 9.5 }, splitLine: { lineStyle: { color: '#172338' } } },
      yAxis: { type: 'category', data: items.map((x: any) => x.factor), axisLabel: { color: '#cbd5e1', fontSize: 10.5 }, axisLine: { show: false }, axisTick: { show: false } },
      series: [{
        type: 'bar',
        barWidth: 11,
        data: items.map((x: any) => ({
          value: x.z_score,
          itemStyle: { color: x.z_score >= 0 ? '#3b82f6' : '#ef4444', borderRadius: 2 },
          label: { show: true, position: x.z_score >= 0 ? 'right' : 'left', color: '#cbd5e1', fontSize: 9.5, formatter: `${x.z_score >= 0 ? '+' : ''}${x.z_score.toFixed(2)}` },
        })),
      }],
    };
  }, [data]);

  if (!data) {
    return <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">正在加载机构级风险分析引擎...</div>;
  }

  const k = data.kpis;
  const allocList = allocTab === 'asset' ? data.asset_allocation : data.sector_allocation;

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Left Sidebar (Matching Slide 4) */}
      <aside className="w-40 shrink-0 bg-[#0c1322] border-r border-[#1a263c] p-2.5 space-y-1 select-none">
        <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">组合与风险</div>
        {[
          { id: 'overview', label: '组合总览', icon: PieChart },
          { id: 'stress', label: '情景与压力测试', icon: Flame },
          { id: 'optimize', label: '组合优化器', icon: Sliders },
          { id: 'compliance', label: '合规与风控红线', icon: ShieldCheck },
        ].map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setSection(item.id as any)}
              className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-xs transition cursor-pointer ${
                active ? 'bg-[#1b3563] text-white font-medium border border-blue-500/30' : 'text-slate-400 hover:text-white hover:bg-[#131e33]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-blue-400' : 'text-slate-500'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}

        <div className="pt-4 px-2 space-y-1 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5"><Compass className="w-3 h-3" /> Brinson 归因</div>
          <div className="flex items-center gap-1.5"><Gauge className="w-3 h-3" /> Barra 7因子模型</div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 overflow-y-auto p-3 space-y-3">
        {/* Top Header + 9-Metric KPI Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h1 className="text-[17px] font-semibold text-white">组合风险与分析</h1>
            <span className="px-2.5 py-1 rounded bg-[#0e1628] border border-[#1d2b44] text-xs text-slate-200">{data.portfolio}</span>
            <span className="px-2.5 py-1 rounded bg-[#0e1628] border border-[#1d2b44] text-xs text-slate-400">基准: {data.benchmark}</span>
            <span className="px-2.5 py-1 rounded bg-[#0e1628] border border-[#1d2b44] text-xs text-slate-400">币种: CNY</span>
          </div>
          <button onClick={load} className="text-xs text-slate-400 hover:text-blue-400 flex items-center gap-1 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> 更新于 {data.updated_at}
          </button>
        </div>

        <div className="eq-card p-3 grid grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-2 tabular-nums">
          <div>
            <div className="text-[10.5px] text-slate-400">组合净值</div>
            <div className="text-base font-bold text-white mt-0.5">{k.nav.toFixed(4)}</div>
          </div>
          <div>
            <div className="text-[10.5px] text-slate-400">累计收益</div>
            <div className="text-base font-bold text-emerald-400 mt-0.5">{k.cum_return_pct >= 0 ? '+' : ''}{k.cum_return_pct}%</div>
          </div>
          <div>
            <div className="text-[10.5px] text-slate-400">年化收益</div>
            <div className="text-base font-bold text-white mt-0.5">{k.annual_return_pct}%</div>
          </div>
          <div>
            <div className="text-[10.5px] text-slate-400">年化波动</div>
            <div className="text-base font-bold text-white mt-0.5">{k.annual_vol_pct}%</div>
          </div>
          <div>
            <div className="text-[10.5px] text-slate-400">最大回撤</div>
            <div className="text-base font-bold text-white mt-0.5">{k.max_drawdown_pct}%</div>
          </div>
          <div>
            <div className="text-[10.5px] text-slate-400">夏普比率</div>
            <div className="text-base font-bold text-white mt-0.5">{k.sharpe}</div>
          </div>
          <div>
            <div className="text-[10.5px] text-slate-400">信息比率</div>
            <div className="text-base font-bold text-white mt-0.5">{k.info_ratio}</div>
          </div>
          <div>
            <div className="text-[10.5px] text-slate-400">Beta (vs 基准)</div>
            <div className="text-base font-bold text-white mt-0.5">{k.beta}</div>
          </div>
          <div>
            <div className="text-[10.5px] text-slate-400">组合敞口</div>
            <div className="text-base font-bold text-blue-300 mt-0.5">{k.exposure_pct}%</div>
          </div>
        </div>

        {section === 'overview' && (
          <>
            {/* Row 1: Asset Allocation Donut + Security Risk Contribution + 7x7 Factor Correlation Matrix */}
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-12 lg:col-span-4 eq-card overflow-hidden">
                <div className="eq-card-header">
                  <span className="text-xs font-semibold text-white">组合资产配置</span>
                  <div className="flex gap-1 text-[11px]">
                    <button onClick={() => setAllocTab('asset')} className={`px-2 py-0.5 rounded cursor-pointer ${allocTab === 'asset' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>资产类别</button>
                    <button onClick={() => setAllocTab('sector')} className={`px-2 py-0.5 rounded cursor-pointer ${allocTab === 'sector' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>行业分布</button>
                  </div>
                </div>
                <div className="p-2.5 grid grid-cols-12 items-center gap-2">
                  <div className="col-span-5 relative">
                    <EChartBox option={donutOption} height={190} />
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none tabular-nums">
                      <div className="text-xs font-bold text-white">{(k.total_assets_cny / 10000).toFixed(2)}万</div>
                      <div className="text-[10px] text-slate-400">组合市值(CNY)</div>
                    </div>
                  </div>
                  <div className="col-span-7 text-[11.5px] tabular-nums space-y-1.5">
                    {allocList.slice(0, 5).map((item: any) => (
                      <div key={item.name} className="flex items-center justify-between border-b border-[#152034] pb-1 last:border-0">
                        <span className="text-slate-300 truncate">{item.name}</span>
                        <div className="flex gap-3">
                          <span className="text-white font-medium">{item.weight}%</span>
                          <span className="text-slate-400 w-12 text-right">{item.value_wan}万</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="col-span-12 lg:col-span-4 eq-card overflow-hidden">
                <div className="eq-card-header">
                  <span className="text-xs font-semibold text-white">证券风险贡献分析</span>
                </div>
                <div className="p-2">
                  <EChartBox option={riskContribOption} height={195} />
                </div>
              </div>

              <div className="col-span-12 lg:col-span-4 eq-card overflow-hidden">
                <div className="eq-card-header">
                  <span className="text-xs font-semibold text-white">因子相关性矩阵 (7×7 风格因子)</span>
                </div>
                <div className="p-1.5">
                  <EChartBox option={corrOption} height={200} />
                </div>
              </div>
            </div>

            {/* Row 2: Dual-Axis NAV & Drawdown + Top-8 Active Exposures */}
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-12 lg:col-span-7 eq-card overflow-hidden">
                <div className="eq-card-header">
                  <span className="text-xs font-semibold text-white">组合净值与回撤</span>
                </div>
                <div className="p-2.5 grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-12 md:col-span-9">
                    <EChartBox option={navDdOption} height={210} />
                  </div>
                  <div className="col-span-12 md:col-span-3 bg-[#0b1220] border border-[#1a273e] rounded-md p-2.5 text-[11px] tabular-nums space-y-1.5">
                    <div className="text-slate-400 font-medium border-b border-[#1a273e] pb-1">区间回撤统计</div>
                    <div className="flex justify-between"><span className="text-slate-400">组合收益</span><span className="text-emerald-400">+{data.nav_drawdown.summary.portfolio_ret}%</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">基准收益</span><span className="text-rose-400">{data.nav_drawdown.summary.benchmark_ret}%</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">超额收益</span><span className="text-emerald-400">+{data.nav_drawdown.summary.excess_ret}%</span></div>
                    <div className="flex justify-between pt-1 border-t border-[#1a273e]"><span className="text-slate-400">最大回撤</span><span className="text-white">{data.nav_drawdown.summary.max_dd}%</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">发生日</span><span className="text-slate-300">{data.nav_drawdown.summary.dd_date}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">恢复日</span><span className="text-slate-300">{data.nav_drawdown.summary.recovery_date}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">恢复天数</span><span className="text-blue-300">{data.nav_drawdown.summary.recovery_days} 天</span></div>
                  </div>
                </div>
              </div>

              <div className="col-span-12 lg:col-span-5 eq-card overflow-hidden">
                <div className="eq-card-header">
                  <span className="text-xs font-semibold text-white">主要敞口 (多头, 前 8 行业)</span>
                </div>
                <table className="w-full text-[11.5px] tabular-nums">
                  <thead>
                    <tr className="text-slate-400 border-b border-[#19263d]">
                      <th className="text-left py-2 px-3">行业</th>
                      <th className="text-right py-2 px-2">权重</th>
                      <th className="text-right py-2 px-2">相对基准</th>
                      <th className="text-right py-2 px-2">风险贡献</th>
                      <th className="text-right py-2 px-3">边际风险</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.exposures_industry.map((row: any) => (
                      <tr key={row.name} className="border-b border-[#141f33] last:border-0 hover:bg-[#152238]">
                        <td className="py-1.5 px-3 text-slate-200">{row.name}</td>
                        <td className="py-1.5 px-2 text-right text-white">{row.weight.toFixed(1)}%</td>
                        <td className={`py-1.5 px-2 text-right ${row.active >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {row.active >= 0 ? '+' : ''}{row.active.toFixed(1)}%
                        </td>
                        <td className="py-1.5 px-2 text-right text-blue-300">{row.risk_contrib.toFixed(1)}%</td>
                        <td className="py-1.5 px-3 text-right text-slate-300">{row.marginal_risk.toFixed(2)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Row 3: Portfolio Risk Comparison + Standardized Factor Z-Score + Risk Budget vs Actual */}
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-12 lg:col-span-4 eq-card overflow-hidden">
                <div className="eq-card-header">
                  <span className="text-xs font-semibold text-white">组合风险指标</span>
                </div>
                <table className="w-full text-[11.5px] tabular-nums">
                  <thead>
                    <tr className="text-slate-400 border-b border-[#19263d]">
                      <th className="text-left py-2 px-3">指标</th>
                      <th className="text-right py-2 px-2">组合</th>
                      <th className="text-right py-2 px-2">基准</th>
                      <th className="text-right py-2 px-3">超额</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.risk_comparison.map((r: any) => (
                      <tr key={r.metric} className="border-b border-[#141f33] last:border-0">
                        <td className="py-2 px-3 text-slate-300">{r.metric}</td>
                        <td className="py-2 px-2 text-right text-white font-medium">{r.portfolio}</td>
                        <td className="py-2 px-2 text-right text-slate-400">{r.benchmark}</td>
                        <td className={`py-2 px-3 text-right font-medium ${r.excess.startsWith('+') ? 'text-emerald-400' : r.excess.startsWith('-') ? 'text-rose-400' : 'text-slate-400'}`}>
                          {r.excess}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="col-span-12 lg:col-span-4 eq-card overflow-hidden">
                <div className="eq-card-header">
                  <span className="text-xs font-semibold text-white">因子暴露 (标准化 Z 分数)</span>
                </div>
                <div className="p-2">
                  <EChartBox option={zScoreOption} height={205} />
                </div>
              </div>

              <div className="col-span-12 lg:col-span-4 eq-card overflow-hidden">
                <div className="eq-card-header">
                  <span className="text-xs font-semibold text-white">风险预算 vs 实际贡献</span>
                </div>
                <table className="w-full text-[11.5px] tabular-nums">
                  <thead>
                    <tr className="text-slate-400 border-b border-[#19263d]">
                      <th className="text-left py-2.5 px-3">风险来源</th>
                      <th className="text-right py-2.5 px-2">预算</th>
                      <th className="text-right py-2.5 px-2">实际</th>
                      <th className="text-right py-2.5 px-3">偏离</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.risk_budget.map((b: any) => (
                      <tr key={b.source} className="border-b border-[#141f33] last:border-0">
                        <td className="py-2.5 px-3 text-slate-200">{b.source}</td>
                        <td className="py-2.5 px-2 text-right text-slate-400">{b.budget.toFixed(2)}%</td>
                        <td className="py-2.5 px-2 text-right text-white font-medium">{b.actual.toFixed(2)}%</td>
                        <td className={`py-2.5 px-3 text-right font-semibold ${b.diff > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {b.diff > 0 ? '+' : ''}{b.diff.toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {section === 'stress' && (
          <div className="eq-card p-4 space-y-3">
            <h2 className="text-sm font-semibold text-white">机构级历史情景与宏观压力测试</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 tabular-nums">
              {data.stress_scenarios.map((sc: any) => (
                <div key={sc.id} className="bg-[#0b1220] border border-[#1d2b44] rounded-lg p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">{sc.name}</span>
                    {sc.var_breach ? (
                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10.5px] flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> 触发预警
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10.5px]">可控</span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-[#111a2e] rounded p-2">
                      <div className="text-slate-400 text-[10.5px]">市场基准冲击</div>
                      <div className="text-sm font-bold text-slate-200 mt-0.5">{sc.market_shock > 0 ? '+' : ''}{sc.market_shock}%</div>
                    </div>
                    <div className="bg-[#111a2e] rounded p-2">
                      <div className="text-slate-400 text-[10.5px]">组合预估净值影响</div>
                      <div className={`text-sm font-bold mt-0.5 ${sc.portfolio_impact < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {sc.portfolio_impact > 0 ? '+' : ''}{sc.portfolio_impact}%
                      </div>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-400">应对建议: <span className="text-blue-300">{sc.hedge_advice}</span></div>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'optimize' && (
          <div className="eq-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">机构级组合权重优化器 (Markowitz / 风险平价 / 最小方差)</h2>
              <div className="flex gap-1.5 text-xs">
                {[
                  { id: 'risk_parity', label: '风险平价 (Risk Parity)' },
                  { id: 'max_sharpe', label: '最大夏普 (Max Sharpe)' },
                  { id: 'min_variance', label: '最小方差 (Min Variance)' },
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setOptMethod(m.id as any)}
                    className={`px-3 py-1.5 rounded cursor-pointer ${
                      optMethod === m.id ? 'bg-blue-600 text-white font-medium' : 'bg-[#0e1628] border border-[#1d2b44] text-slate-400'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
            {optResult && (
              <>
                <div className="grid grid-cols-3 gap-3 text-xs tabular-nums">
                  <div className="bg-[#0b1220] border border-[#1a273e] rounded p-3">
                    <div className="text-slate-400">优化后预期年化收益</div>
                    <div className="text-lg font-bold text-emerald-400 mt-0.5">+{optResult.expected_annual_return}%</div>
                  </div>
                  <div className="bg-[#0b1220] border border-[#1a273e] rounded p-3">
                    <div className="text-slate-400">优化后预期年化波动</div>
                    <div className="text-lg font-bold text-white mt-0.5">{optResult.expected_annual_vol}%</div>
                  </div>
                  <div className="bg-[#0b1220] border border-[#1a273e] rounded p-3">
                    <div className="text-slate-400">优化后预期夏普比率</div>
                    <div className="text-lg font-bold text-blue-300 mt-0.5">{optResult.expected_sharpe}</div>
                  </div>
                </div>
                <table className="w-full text-xs tabular-nums">
                  <thead>
                    <tr className="text-slate-400 border-b border-[#19263d]">
                      <th className="text-left py-2 px-3">证券</th>
                      <th className="text-left py-2 px-2">市场</th>
                      <th className="text-right py-2 px-2">当前权重</th>
                      <th className="text-right py-2 px-2">优化目标权重</th>
                      <th className="text-right py-2 px-2">调整幅度</th>
                      <th className="text-right py-2 px-3">操作建议</th>
                    </tr>
                  </thead>
                  <tbody>
                    {optResult.allocations.map((a: any) => (
                      <tr key={a.symbol} className="border-b border-[#141f33] last:border-0">
                        <td className="py-2 px-3 text-white font-medium">{a.name} <span className="text-slate-500 font-mono">{a.symbol}</span></td>
                        <td className="py-2 px-2 text-slate-400">{a.market}</td>
                        <td className="py-2 px-2 text-right text-slate-300">{a.current_weight}%</td>
                        <td className="py-2 px-2 text-right text-blue-300 font-semibold">{a.target_weight}%</td>
                        <td className={`py-2 px-2 text-right ${a.delta_pct > 0 ? 'text-emerald-400' : a.delta_pct < 0 ? 'text-rose-400' : 'text-slate-400'}`}>
                          {a.delta_pct > 0 ? '+' : ''}{a.delta_pct}%
                        </td>
                        <td className="py-2 px-3 text-right">
                          <span className={`px-2 py-0.5 rounded text-[11px] ${a.action === '加仓' ? 'bg-emerald-500/15 text-emerald-300' : a.action === '减仓' ? 'bg-rose-500/15 text-rose-300' : 'bg-slate-700/40 text-slate-300'}`}>
                            {a.action}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
        )}

        {section === 'compliance' && (
          <div className="eq-card p-4 space-y-3">
            <h2 className="text-sm font-semibold text-white">事前/事中风控与合规边界监控</h2>
            <div className="space-y-2">
              {data.compliance_rules.map((c: any) => (
                <div key={c.rule} className="flex items-center justify-between bg-[#0b1220] border border-[#1d2b44] rounded-md px-4 py-3 text-xs tabular-nums">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className={`w-4 h-4 ${c.status === '合规' ? 'text-emerald-400' : 'text-amber-400'}`} />
                    <span className="text-white font-medium">{c.rule}</span>
                  </div>
                  <div className="flex items-center gap-6">
                    <span className="text-slate-400">红线阈值: <strong className="text-slate-200">{c.limit}</strong></span>
                    <span className="text-slate-400">当前实测: <strong className="text-blue-300">{c.current}</strong></span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] ${c.status === '合规' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                      {c.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
