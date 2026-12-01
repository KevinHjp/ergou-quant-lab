import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  FlaskConical,
  Folder,
  Layers,
  Play,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { api } from '../api/client';
import { EChartBox } from '../components/EChartBox';

interface ResearchBacktestViewProps {
  onOpenStock: (symbol: string) => void;
}

function monthCellClass(v: number | null): string {
  if (v === null || v === undefined) return 'bg-[#0e1628] text-slate-600';
  if (v >= 2.5) return 'bg-emerald-700/80 text-white';
  if (v >= 1.2) return 'bg-emerald-800/75 text-emerald-100';
  if (v > 0) return 'bg-emerald-950/80 text-emerald-300';
  if (v > -1.0) return 'bg-rose-950/80 text-rose-300';
  return 'bg-rose-800/80 text-rose-100';
}

export const ResearchBacktestView: React.FC<ResearchBacktestViewProps> = ({ onOpenStock }) => {
  const [leftSection, setLeftSection] = useState<'strategy' | 'alpha' | 'nl' | 'notes'>('strategy');
  const [strategyId, setStrategyId] = useState('vqm_multi');
  const [benchmark, setBenchmark] = useState('中美综合指数');
  const [rollingMetric, setRollingMetric] = useState<'sharpe' | 'vol'>('sharpe');
  const [factorMetric, setFactorMetric] = useState<'ic_mean' | 'ic_ir' | 'long_short'>('ic_mean');
  const [bt, setBt] = useState<any>(null);
  const [running, setRunning] = useState(false);

  // Alpha Lab State
  const [factorOverview, setFactorOverview] = useState<any>(null);
  const [selectedFactorId, setSelectedFactorId] = useState('quality_roe');
  const [factorDetail, setFactorDetail] = useState<any>(null);
  const [customExpr, setCustomExpr] = useState('rank(roe) * 0.5 + rank(mom) * 0.3 - rank(vol) * 0.2');
  const [customResult, setCustomResult] = useState<any>(null);

  // Natural Language Strategy State
  const [nlPrompt, setNlPrompt] = useState('精选高ROE、低估值且12个月动量强的美股和A股20只，月度调仓，单票止损8%');
  const [nlResult, setNlResult] = useState<any>(null);

  // Research Notes State
  const [notes, setNotes] = useState<any[]>([]);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');

  const runStrategyBacktest = async (sid = strategyId, bench = benchmark) => {
    setRunning(true);
    try {
      const res = await api.runBacktest({ strategy_id: sid, benchmark: bench });
      setBt(res);
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    runStrategyBacktest('vqm_multi', '中美综合指数');
    api.alphaFactors().then(setFactorOverview).catch(() => {});
    api.listNotes().then((r) => setNotes(r.notes || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (leftSection === 'alpha') {
      api.alphaFactorDetail(selectedFactorId).then(setFactorDetail).catch(() => {});
    }
  }, [leftSection, selectedFactorId]);

  const equityOption = useMemo(() => {
    if (!bt) return {};
    const bandDiff = bt.ci_upper.map((u: number, idx: number) => Number((u - bt.ci_lower[idx]).toFixed(2)));
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      legend: { top: 0, textStyle: { color: '#94a3b8', fontSize: 11 }, data: ['多策略组合', '基准', '超额收益 (右轴)'] },
      grid: { left: 48, right: 56, top: 32, bottom: 24 },
      xAxis: { type: 'category', data: bt.dates, boundaryGap: false, axisLine: { lineStyle: { color: '#24344f' } }, axisLabel: { color: '#7c8da8', fontSize: 10 } },
      yAxis: [
        { type: 'value', axisLabel: { color: '#7c8da8', fontSize: 10, formatter: '{value}%' }, splitLine: { lineStyle: { color: '#172338' } } },
        { type: 'value', position: 'right', axisLabel: { color: '#64748b', fontSize: 10, formatter: '{value}%' }, splitLine: { show: false } },
      ],
      series: [
        { name: 'CI下轨', type: 'line', data: bt.ci_lower, stack: 'ci', lineStyle: { opacity: 0 }, symbol: 'none', silent: true },
        { name: '95%置信区间', type: 'line', data: bandDiff, stack: 'ci', lineStyle: { opacity: 0 }, areaStyle: { color: 'rgba(59,130,246,0.16)' }, symbol: 'none', silent: true },
        {
          name: '多策略组合',
          type: 'line',
          data: bt.strategy_curve,
          showSymbol: false,
          lineStyle: { color: '#3b82f6', width: 2.3 },
          endLabel: { show: true, formatter: '+{c}%', backgroundColor: '#2563eb', color: '#fff', padding: [2, 6], borderRadius: 3, fontSize: 10 },
        },
        {
          name: '基准',
          type: 'line',
          data: bt.benchmark_curve,
          showSymbol: false,
          lineStyle: { color: '#94a3b8', width: 1.5 },
          endLabel: { show: true, formatter: '+{c}%', backgroundColor: '#334155', color: '#e2e8f0', padding: [2, 6], borderRadius: 3, fontSize: 10 },
        },
        {
          name: '超额收益 (右轴)',
          type: 'line',
          yAxisIndex: 1,
          data: bt.excess_curve,
          showSymbol: false,
          lineStyle: { color: '#38bdf8', width: 1.2, type: 'dashed' },
        },
      ],
    };
  }, [bt]);

  const factorBarOption = useMemo(() => {
    if (!bt?.factor_performance) return {};
    const items = [...bt.factor_performance].reverse();
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      grid: { left: 74, right: 34, top: 8, bottom: 20 },
      xAxis: { type: 'value', axisLabel: { color: '#7c8da8', fontSize: 10 }, splitLine: { lineStyle: { color: '#172338' } } },
      yAxis: { type: 'category', data: items.map((x: any) => x.name), axisLabel: { color: '#cbd5e1', fontSize: 10.5 }, axisLine: { show: false }, axisTick: { show: false } },
      series: [{
        type: 'bar',
        barWidth: 12,
        data: items.map((x: any) => {
          const val = x[factorMetric];
          return {
            value: val,
            itemStyle: { color: val >= 0 ? '#3b82f6' : '#64748b', borderRadius: 2 },
            label: { show: true, position: val >= 0 ? 'right' : 'left', color: '#cbd5e1', fontSize: 10, formatter: `${val}` },
          };
        }),
      }],
    };
  }, [bt, factorMetric]);

  const rollingOption = useMemo(() => {
    if (!bt) return {};
    const vals = rollingMetric === 'sharpe' ? bt.rolling_sharpe : bt.rolling_vol;
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      grid: { left: 38, right: 42, top: 12, bottom: 22 },
      xAxis: { type: 'category', data: bt.dates, boundaryGap: false, axisLine: { lineStyle: { color: '#24344f' } }, axisLabel: { color: '#7c8da8', fontSize: 9.5 } },
      yAxis: { type: 'value', axisLabel: { color: '#7c8da8', fontSize: 9.5 }, splitLine: { lineStyle: { color: '#172338' } } },
      series: [{
        type: 'line',
        data: vals,
        showSymbol: false,
        lineStyle: { color: '#3b82f6', width: 1.8 },
        areaStyle: { color: 'rgba(59,130,246,0.22)' },
        endLabel: { show: true, formatter: '{c}', backgroundColor: '#2563eb', color: '#fff', padding: [2, 5], borderRadius: 3, fontSize: 10 },
      }],
    };
  }, [bt, rollingMetric]);

  const ddOption = useMemo(() => {
    if (!bt) return {};
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      grid: { left: 42, right: 16, top: 14, bottom: 20 },
      xAxis: { type: 'category', data: bt.dates, boundaryGap: false, axisLabel: { show: false }, axisLine: { lineStyle: { color: '#24344f' } } },
      yAxis: { type: 'value', max: 0, axisLabel: { color: '#7c8da8', fontSize: 9.5, formatter: '{value}%' }, splitLine: { lineStyle: { color: '#172338' } } },
      series: [{
        type: 'line',
        data: bt.drawdown_curve,
        showSymbol: false,
        lineStyle: { color: '#3b82f6', width: 1.5 },
        areaStyle: { color: 'rgba(59,130,246,0.28)' },
        markPoint: {
          symbolSize: 38,
          itemStyle: { color: '#2563eb' },
          label: { color: '#fff', fontSize: 9.5, formatter: `${bt.summary.max_drawdown}%` },
          data: [{ type: 'min', name: '最大回撤' }],
        },
      }],
    };
  }, [bt]);

  const quantileOption = useMemo(() => {
    if (!factorDetail?.quantiles) return {};
    const colors = ['#ef4444', '#f59e0b', '#94a3b8', '#38bdf8', '#10b981'];
    const entries = Object.entries(factorDetail.quantiles);
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      legend: { top: 0, textStyle: { color: '#94a3b8', fontSize: 10.5 } },
      grid: { left: 44, right: 16, top: 30, bottom: 24 },
      xAxis: { type: 'category', data: factorDetail.months, axisLabel: { color: '#7c8da8', fontSize: 10 } },
      yAxis: { type: 'value', scale: true, axisLabel: { color: '#7c8da8', fontSize: 10 }, splitLine: { lineStyle: { color: '#172338' } } },
      series: entries.map(([name, vals], idx) => ({
        name,
        type: 'line',
        data: vals,
        showSymbol: false,
        lineStyle: { color: colors[idx % colors.length], width: idx === 4 ? 2.4 : 1.4 },
      })),
    };
  }, [factorDetail]);

  const exportCsv = () => {
    if (!bt?.comparison_table) return;
    const header = '策略名称,类型,投资范围,年化收益%,年化波动%,夏普比率,最大回撤%,信息比率,IC均值,IC_IR\n';
    const rows = bt.comparison_table
      .map((r: any) => `${r.name},${r.strategy_type},${r.universe},${r.annual_return},${r.annual_vol},${r.sharpe},${r.max_drawdown},${r.info_ratio},${r.ic_mean},${r.ic_ir}`)
      .join('\n');
    const blob = new Blob(['\ufeff' + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ergou_quant_backtest_comparison.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleEvalCustom = async () => {
    try {
      const res = await api.alphaCustom({ name: '自定义Alpha公式', expression: customExpr, market: '中美双市场' });
      setCustomResult(res);
    } catch (e: any) {
      setCustomResult({ error: e.message });
    }
  };

  const handleRunNL = async () => {
    if (!nlPrompt.trim()) return;
    setRunning(true);
    try {
      const res = await api.runNLStrategy(nlPrompt);
      setNlResult(res);
      setBt(res.backtest);
    } finally {
      setRunning(false);
    }
  };

  const handleAddNote = async () => {
    if (!noteTitle.trim() || !noteBody.trim()) return;
    await api.createNote({ title: noteTitle, symbol: 'VQM', tags: '多因子,研究记录', content: noteBody });
    setNoteTitle('');
    setNoteBody('');
    const r = await api.listNotes();
    setNotes(r.notes || []);
  };

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Left Quant Research Sidebar (Matching Slide 3) */}
      <aside className="w-44 shrink-0 bg-[#0c1322] border-r border-[#1a263c] p-2.5 flex flex-col justify-between select-none">
        <div className="space-y-1">
          <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">量化研究</div>
          {[
            { id: 'strategy', label: '策略研究与回测', icon: TrendingUp },
            { id: 'alpha', label: 'Alpha 因子实验室', icon: FlaskConical },
            { id: 'nl', label: '自然语言策略', icon: Sparkles },
            { id: 'notes', label: '研究笔记档案', icon: BookOpen },
          ].map((item) => {
            const Icon = item.icon;
            const active = leftSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setLeftSection(item.id as any)}
                className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-xs transition cursor-pointer ${
                  active ? 'bg-[#1b3563] text-white font-medium border border-blue-500/30' : 'text-slate-400 hover:text-white hover:bg-[#131e33]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-blue-400' : 'text-slate-500'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-4 pb-1 px-2 text-[11px] font-semibold text-slate-500">研究池</div>
          <div className="space-y-1 text-xs text-slate-300 tabular-nums">
            {[
              { name: '全市场', count: '10,172' },
              { name: 'A 股', count: '5,549' },
              { name: '美股', count: '4,623' },
              { name: '自定义', count: '3' },
            ].map((pool) => (
              <div key={pool.name} className="flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-[#131e33]">
                <span className="flex items-center gap-2 text-slate-300">
                  <Folder className="w-3.5 h-3.5 text-slate-500" />
                  {pool.name}
                </span>
                <span className="text-[11px] text-slate-500">{pool.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-2.5 rounded-md bg-[#10192b] border border-[#1d2b44] text-[11px] text-slate-400">
          <div className="text-blue-300 font-medium flex items-center gap-1">
            <Layers className="w-3.5 h-3.5" /> 登记因子: 148
          </div>
          <div className="mt-0.5">含息复权 · 防未来函数</div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 overflow-y-auto p-3 space-y-3">
        {leftSection === 'strategy' && bt && (
          <>
            {/* Top Bar (Matching Slide 3) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <select
                  value={strategyId}
                  onChange={(e) => {
                    setStrategyId(e.target.value);
                    runStrategyBacktest(e.target.value, benchmark);
                  }}
                  className="bg-[#0e1628] border border-[#223454] rounded-md px-3 py-1.5 text-sm font-semibold text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="vqm_multi">多策略研究: 价值 × 质量 × 动量 (中美双市场)</option>
                  <option value="value_plus">单因子增强: 价值增强 Value+ (A股)</option>
                  <option value="quality_core">单因子研究: 质量因子 Quality (中美双市场)</option>
                  <option value="momentum_12m">单因子研究: 12M 动量因子 (中美双市场)</option>
                  <option value="low_vol">单因子防守: 低波动 LVol (A股)</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1.5 rounded bg-[#0e1628] border border-[#1d2b44] text-slate-300 tabular-nums">
                  {bt.start_date} ~ {bt.end_date}
                </span>
                <select
                  value={benchmark}
                  onChange={(e) => {
                    setBenchmark(e.target.value);
                    runStrategyBacktest(strategyId, e.target.value);
                  }}
                  className="bg-[#0e1628] border border-[#1d2b44] rounded px-2.5 py-1.5 text-slate-300"
                >
                  <option value="中美综合指数">基准: 中美综合指数</option>
                  <option value="沪深300">基准: 沪深300</option>
                  <option value="标普500">基准: 标普500</option>
                </select>
                <button
                  onClick={() => runStrategyBacktest()}
                  disabled={running}
                  className="px-3.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {running ? '计算中...' : '运行回测'}
                </button>
              </div>
            </div>

            {/* 7-KPI Bar + Right Factor Performance & Rolling Metric */}
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-12 xl:col-span-9 flex flex-col gap-3">
                {/* KPI Strip */}
                <div className="eq-card p-3 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 tabular-nums">
                  <div>
                    <div className="text-[11px] text-slate-400">策略累计收益</div>
                    <div className="text-lg font-bold text-white mt-0.5">+{bt.summary.total_return.toFixed(2)}%</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">基准累计收益</div>
                    <div className="text-lg font-bold text-slate-200 mt-0.5">+{bt.summary.benchmark_return.toFixed(2)}%</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">超额收益</div>
                    <div className="text-lg font-bold text-emerald-400 mt-0.5">+{bt.summary.excess_return.toFixed(2)}%</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">年化收益</div>
                    <div className="text-lg font-bold text-white mt-0.5">+{bt.summary.annual_return.toFixed(2)}%</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">年化波动</div>
                    <div className="text-lg font-bold text-white mt-0.5">{bt.summary.annual_vol.toFixed(2)}%</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">夏普比率</div>
                    <div className="text-lg font-bold text-white mt-0.5">{bt.summary.sharpe.toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">最大回撤</div>
                    <div className="text-lg font-bold text-rose-400 mt-0.5">{bt.summary.max_drawdown.toFixed(2)}%</div>
                  </div>
                </div>

                {/* Main Cumulative Return Curve */}
                <div className="eq-card overflow-hidden">
                  <div className="eq-card-header">
                    <span className="text-xs font-semibold text-white">累计收益曲线 (含 95% 置信区间与双边交易成本 {bt.summary.cost_drag_bps} bps)</span>
                    <span className="text-[11px] text-slate-400 tabular-nums">Calmar {bt.summary.calmar} · 胜率 {bt.summary.win_rate}%</span>
                  </div>
                  <div className="p-2">
                    <EChartBox option={equityOption} height={245} />
                  </div>
                </div>
              </div>

              {/* Right Column: Factor Performance + Rolling 12M */}
              <div className="col-span-12 xl:col-span-3 flex flex-col gap-3">
                <div className="eq-card overflow-hidden">
                  <div className="eq-card-header">
                    <span className="text-xs font-semibold text-white">因子表现 (全样本)</span>
                    <select
                      value={factorMetric}
                      onChange={(e) => setFactorMetric(e.target.value as any)}
                      className="bg-[#0b1220] border border-[#223454] rounded text-[11px] text-slate-300 px-1.5 py-0.5"
                    >
                      <option value="ic_mean">IC 均值</option>
                      <option value="ic_ir">IC_IR</option>
                      <option value="long_short">多空收益%</option>
                    </select>
                  </div>
                  <div className="p-1.5">
                    <EChartBox option={factorBarOption} height={175} />
                  </div>
                </div>

                <div className="eq-card overflow-hidden flex-1">
                  <div className="eq-card-header">
                    <span className="text-xs font-semibold text-white">滚动指标 (12 个月)</span>
                    <select
                      value={rollingMetric}
                      onChange={(e) => setRollingMetric(e.target.value as any)}
                      className="bg-[#0b1220] border border-[#223454] rounded text-[11px] text-slate-300 px-1.5 py-0.5"
                    >
                      <option value="sharpe">夏普比率</option>
                      <option value="vol">年化波动%</option>
                    </select>
                  </div>
                  <div className="p-1.5">
                    <EChartBox option={rollingOption} height={145} />
                  </div>
                </div>
              </div>
            </div>

            {/* Middle Row: Annual Table + 12-Month Returns Heatmap + Drawdown Curve */}
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-12 lg:col-span-3 eq-card overflow-hidden">
                <div className="eq-card-header">
                  <span className="text-xs font-semibold text-white">年度收益</span>
                </div>
                <table className="w-full text-[11.5px] tabular-nums">
                  <thead>
                    <tr className="text-slate-400 border-b border-[#19263d]">
                      <th className="text-left py-2 px-3">年份</th>
                      <th className="text-right py-2 px-2">策略</th>
                      <th className="text-right py-2 px-2">基准</th>
                      <th className="text-right py-2 px-3">超额</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bt.annual_returns.map((r: any) => (
                      <tr key={r.year} className="border-b border-[#141f33] last:border-0">
                        <td className="py-2 px-3 text-slate-200">{r.year}</td>
                        <td className={`py-2 px-2 text-right font-medium ${r.strategy >= 0 ? 'text-blue-400' : 'text-rose-400'}`}>
                          {r.strategy >= 0 ? '+' : ''}{r.strategy.toFixed(2)}%
                        </td>
                        <td className="py-2 px-2 text-right text-slate-300">
                          {r.benchmark >= 0 ? '+' : ''}{r.benchmark.toFixed(2)}%
                        </td>
                        <td className="py-2 px-3 text-right text-emerald-400 font-medium">
                          +{r.excess.toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="col-span-12 lg:col-span-5 eq-card overflow-hidden">
                <div className="eq-card-header">
                  <span className="text-xs font-semibold text-white">月度收益热力图 (%)</span>
                </div>
                <div className="p-2.5 overflow-x-auto">
                  <table className="w-full text-[11px] tabular-nums text-center border-separate border-spacing-1">
                    <thead>
                      <tr className="text-slate-400">
                        <th className="text-left pr-2">年</th>
                        {Array.from({ length: 12 }, (_, i) => (
                          <th key={i} className="font-normal">{i + 1}月</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {bt.monthly_heatmap.map((row: any) => (
                        <tr key={row.year}>
                          <td className="text-left pr-2 text-slate-300 font-medium">{row.year}</td>
                          {row.months.map((v: number | null, idx: number) => (
                            <td key={idx} className={`py-1 px-1 rounded ${monthCellClass(v)}`}>
                              {v === null ? '—' : v.toFixed(1)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="col-span-12 lg:col-span-4 eq-card overflow-hidden">
                <div className="eq-card-header">
                  <span className="text-xs font-semibold text-white">回撤曲线</span>
                  <span className="text-[11px] text-rose-400 tabular-nums">最大 {bt.summary.max_drawdown}%</span>
                </div>
                <div className="p-1.5">
                  <EChartBox option={ddOption} height={150} />
                </div>
              </div>
            </div>

            {/* Bottom Comparison Table (Matching Slide 3) */}
            <div className="eq-card overflow-hidden">
              <div className="eq-card-header">
                <span className="text-xs font-semibold text-white">策略与组合研究结果</span>
                <button
                  onClick={exportCsv}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#142038] hover:bg-[#1c2e50] border border-[#243757] text-[11px] text-slate-200 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> 导出 CSV
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11.5px] tabular-nums">
                  <thead>
                    <tr className="text-slate-400 border-b border-[#19263d]">
                      <th className="text-left py-2 px-3">策略名称</th>
                      <th className="text-left py-2 px-2">策略类型</th>
                      <th className="text-left py-2 px-2">投资范围</th>
                      <th className="text-right py-2 px-2">年化收益</th>
                      <th className="text-right py-2 px-2">年化波动</th>
                      <th className="text-right py-2 px-2">夏普比率</th>
                      <th className="text-right py-2 px-2">最大回撤</th>
                      <th className="text-right py-2 px-2">信息比率</th>
                      <th className="text-right py-2 px-2">相对基准</th>
                      <th className="text-right py-2 px-2">IC 均值</th>
                      <th className="text-right py-2 px-2">IC_IR</th>
                      <th className="text-right py-2 px-3">多空收益</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bt.comparison_table.map((row: any) => {
                      const active = row.id === strategyId;
                      return (
                        <tr
                          key={row.id}
                          onClick={() => {
                            setStrategyId(row.id);
                            runStrategyBacktest(row.id, benchmark);
                          }}
                          className={`border-b border-[#141f33] last:border-0 cursor-pointer transition ${
                            active ? 'bg-[#172b4d]' : 'hover:bg-[#152238]'
                          }`}
                        >
                          <td className="py-2 px-3 font-medium text-blue-300">{row.name}</td>
                          <td className="py-2 px-2 text-slate-300">{row.strategy_type}</td>
                          <td className="py-2 px-2 text-slate-300">{row.universe}</td>
                          <td className="py-2 px-2 text-right text-white font-semibold">{row.annual_return.toFixed(2)}%</td>
                          <td className="py-2 px-2 text-right text-slate-300">{row.annual_vol.toFixed(2)}%</td>
                          <td className="py-2 px-2 text-right text-slate-100">{row.sharpe.toFixed(2)}</td>
                          <td className="py-2 px-2 text-right text-rose-400">{row.max_drawdown.toFixed(2)}%</td>
                          <td className="py-2 px-2 text-right text-slate-200">{row.info_ratio.toFixed(2)}</td>
                          <td className="py-2 px-2 text-right text-emerald-400 font-medium">+{row.excess_return.toFixed(2)}%</td>
                          <td className="py-2 px-2 text-right text-slate-200">{row.ic_mean.toFixed(3)}</td>
                          <td className="py-2 px-2 text-right text-slate-200">{row.ic_ir.toFixed(2)}</td>
                          <td className="py-2 px-3 text-right text-blue-300 font-medium">{row.long_short.toFixed(2)}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {leftSection === 'alpha' && (
          <div className="space-y-3">
            <div className="grid grid-cols-12 gap-3">
              {/* Factor List */}
              <div className="col-span-12 lg:col-span-5 eq-card overflow-hidden">
                <div className="eq-card-header">
                  <span className="text-xs font-semibold text-white">长短线 Alpha 因子库 (登记 148 因子 · 核心代表)</span>
                </div>
                <div className="divide-y divide-[#152034] max-h-[380px] overflow-y-auto">
                  {(factorOverview?.factors || []).map((f: any) => (
                    <button
                      key={f.id}
                      onClick={() => setSelectedFactorId(f.id)}
                      className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between transition cursor-pointer ${
                        selectedFactorId === f.id ? 'bg-[#172b4d]' : 'hover:bg-[#131e33]'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-white flex items-center gap-2">
                          {f.name}
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#182640] text-blue-300">{f.category}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{f.desc}</div>
                      </div>
                      <div className="text-right tabular-nums text-xs shrink-0 ml-2">
                        <div className={f.ic_mean >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                          IC {f.ic_mean >= 0 ? '+' : ''}{f.ic_mean}
                        </div>
                        <div className="text-[10.5px] text-slate-400">IR {f.ic_ir}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Selected Factor Quantiles & OOS Validation */}
              <div className="col-span-12 lg:col-span-7 flex flex-col gap-3">
                {factorDetail && (
                  <>
                    <div className="eq-card p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div>
                          <div className="text-sm font-semibold text-white">{factorDetail.factor.name} · 五分组净值与样本外验证</div>
                          <div className="text-[11px] font-mono text-blue-300 mt-0.5">{factorDetail.factor.formula}</div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-[11px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          {factorDetail.validation.status} (留存 {factorDetail.validation.ic_retention_pct}%)
                        </span>
                      </div>
                      <EChartBox option={quantileOption} height={225} />
                      <div className="grid grid-cols-5 gap-2 mt-2 pt-2 border-t border-[#1b2942] text-center text-[11px] tabular-nums">
                        {factorDetail.ic_decay.map((d: any) => (
                          <div key={d.horizon} className="bg-[#0b1220] rounded py-1.5 border border-[#1a273e]">
                            <div className="text-slate-400">衰减 {d.horizon}</div>
                            <div className="text-blue-300 font-semibold mt-0.5">IC {d.ic}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Custom Factor Formula Sandbox */}
            <div className="eq-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white">自定义因子表达式沙盒</h3>
                  <p className="text-[11px] text-slate-400">
                    支持变量: <code className="text-blue-300">roe, pe, pb, rev_yoy, profit_yoy, div_yield, vol, beta, mom, cap</code> · 函数: <code className="text-blue-300">rank(), zscore(), log(), abs()</code>
                  </p>
                </div>
                <button
                  onClick={handleEvalCustom}
                  className="px-3.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-xs text-white font-medium cursor-pointer"
                >
                  计算截面 IC 与选股排名
                </button>
              </div>
              <input
                value={customExpr}
                onChange={(e) => setCustomExpr(e.target.value)}
                className="w-full font-mono text-xs px-3 py-2 rounded-md bg-[#0a111f] border border-[#243757] text-cyan-300 focus:outline-none focus:border-blue-500"
              />
              {customResult && !customResult.error && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs tabular-nums">
                    <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                      <div className="text-slate-400">截面 IC 均值</div>
                      <div className="text-base font-bold text-emerald-400">{customResult.metrics.ic_mean}</div>
                    </div>
                    <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                      <div className="text-slate-400">Rank IC</div>
                      <div className="text-base font-bold text-white">{customResult.metrics.rank_ic}</div>
                    </div>
                    <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                      <div className="text-slate-400">IC_IR</div>
                      <div className="text-base font-bold text-blue-300">{customResult.metrics.ic_ir}</div>
                    </div>
                    <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                      <div className="text-slate-400">预期多空年化</div>
                      <div className="text-base font-bold text-emerald-400">{customResult.metrics.long_short_annual_pct}%</div>
                    </div>
                    <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                      <div className="text-slate-400">评估结论</div>
                      <div className="text-sm font-bold text-cyan-300 mt-0.5">{customResult.metrics.verdict}</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
                    {customResult.top_securities.slice(0, 5).map((s: any) => (
                      <button
                        key={s.symbol}
                        onClick={() => onOpenStock(s.symbol)}
                        className="p-2.5 rounded bg-[#0c1425] border border-[#1e2d47] hover:border-blue-500/50 text-left cursor-pointer"
                      >
                        <div className="flex justify-between">
                          <span className="font-mono text-blue-300 font-semibold">#{s.rank} {s.symbol.split('.')[0]}</span>
                          <span className="text-emerald-400 tabular-nums">{s.score}</span>
                        </div>
                        <div className="text-slate-200 mt-0.5">{s.name}</div>
                        <div className="text-[10.5px] text-slate-400 tabular-nums">ROE {s.roe}% · PE {s.pe_ttm}x</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {customResult?.error && <div className="text-xs text-rose-400">公式错误: {customResult.error}</div>}
            </div>
          </div>
        )}

        {leftSection === 'nl' && (
          <div className="space-y-3">
            <div className="eq-card p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-400" />
                <h2 className="text-sm font-semibold text-white">自然语言策略生成与经济回测 (Module 03)</h2>
              </div>
              <textarea
                rows={3}
                value={nlPrompt}
                onChange={(e) => setNlPrompt(e.target.value)}
                className="w-full rounded-md bg-[#0a111f] border border-[#243757] p-3 text-sm text-white focus:outline-none focus:border-blue-500"
                placeholder="用自然语言描述你的选股、因子权重、调仓频率与止损风控..."
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {[
                    '买低估值高股息稳健防守A股15只，季度调仓，止损6%',
                    '聚焦高ROE和强势趋势动量的美股科技龙头10只，周度调仓',
                  ].map((preset) => (
                    <button
                      key={preset}
                      onClick={() => setNlPrompt(preset)}
                      className="px-2.5 py-1 rounded bg-[#131f35] hover:bg-[#1a2c4a] text-slate-300 border border-[#223454] cursor-pointer"
                    >
                      示例: {preset}
                    </button>
                  ))}
                </div>
                <button
                  onClick={handleRunNL}
                  disabled={running}
                  className="px-4 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-xs text-white font-semibold cursor-pointer"
                >
                  {running ? '解析并回测中...' : '解析并运行经济回测'}
                </button>
              </div>
            </div>

            {nlResult && (
              <div className="eq-card p-4 space-y-3">
                <div className="p-3 rounded-md bg-blue-500/10 border border-blue-500/30 text-xs text-blue-200 leading-relaxed">
                  {nlResult.parsed.explanation}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 tabular-nums text-xs">
                  <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                    <div className="text-slate-400">策略累计收益</div>
                    <div className="text-lg font-bold text-emerald-400">+{nlResult.backtest.summary.total_return}%</div>
                  </div>
                  <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                    <div className="text-slate-400">年化收益</div>
                    <div className="text-lg font-bold text-white">+{nlResult.backtest.summary.annual_return}%</div>
                  </div>
                  <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                    <div className="text-slate-400">夏普比率</div>
                    <div className="text-lg font-bold text-blue-300">{nlResult.backtest.summary.sharpe}</div>
                  </div>
                  <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                    <div className="text-slate-400">最大回撤</div>
                    <div className="text-lg font-bold text-rose-400">{nlResult.backtest.summary.max_drawdown}%</div>
                  </div>
                  <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                    <div className="text-slate-400">超额收益</div>
                    <div className="text-lg font-bold text-emerald-400">+{nlResult.backtest.summary.excess_return}%</div>
                  </div>
                </div>
                <EChartBox option={equityOption} height={240} />
              </div>
            )}
          </div>
        )}

        {leftSection === 'notes' && (
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-12 lg:col-span-5 eq-card p-4 space-y-3">
              <h3 className="text-sm font-semibold text-white">新增研究档案笔记</h3>
              <input
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="研究标题（如：半导体周期与质量因子跟踪）"
                className="w-full px-3 py-2 rounded bg-[#0a111f] border border-[#243757] text-xs text-white"
              />
              <textarea
                rows={5}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="记录核心逻辑、因子验证结论与风控观察..."
                className="w-full px-3 py-2 rounded bg-[#0a111f] border border-[#243757] text-xs text-white"
              />
              <button onClick={handleAddNote} className="px-4 py-1.5 rounded bg-blue-600 text-xs text-white font-medium cursor-pointer">
                保存研究笔记
              </button>
            </div>
            <div className="col-span-12 lg:col-span-7 space-y-2.5">
              {notes.map((n) => (
                <div key={n.id} className="eq-card p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">{n.title}</span>
                    <span className="text-[11px] text-slate-500 tabular-nums">{n.created_at}</span>
                  </div>
                  <div className="text-[11px] text-blue-300">{n.symbol} · {n.tags}</div>
                  <p className="text-xs text-slate-300 leading-relaxed">{n.content}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
