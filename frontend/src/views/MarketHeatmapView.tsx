import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Compass,
  Filter,
  Flame,
  Grid2X2,
  LineChart,
  RefreshCw,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { api } from '../api/client';
import { EChartBox } from '../components/EChartBox';

interface MarketHeatmapViewProps {
  onOpenStock: (symbol: string) => void;
}

function heatBg(pct: number): string {
  if (pct >= 2.5) return 'bg-[#117a4b] border-emerald-400/40';
  if (pct >= 1.2) return 'bg-[#146441] border-emerald-500/35';
  if (pct >= 0.3) return 'bg-[#194c38] border-emerald-600/30';
  if (pct > -0.3) return 'bg-[#253246] border-slate-500/30';
  if (pct > -1.0) return 'bg-[#5c262d] border-rose-500/35';
  if (pct > -2.0) return 'bg-[#73262e] border-rose-500/40';
  return 'bg-[#8d242e] border-rose-400/50';
}

export const MarketHeatmapView: React.FC<MarketHeatmapViewProps> = ({ onOpenStock }) => {
  const [market, setMarket] = useState<'美股' | 'A股' | '港股' | '全球'>('美股');
  const [period, setPeriod] = useState<'1日' | '5日' | '20日'>('1日');
  const [subMode, setSubMode] = useState<'heatmap' | 'screener'>('heatmap');
  const [rightListTab, setRightListTab] = useState<'watch' | 'gainers' | 'losers'>('watch');
  const [data, setData] = useState<any>(null);
  const [screenerRows, setScreenerRows] = useState<any[]>([]);
  const [minRoe, setMinRoe] = useState('15');
  const [maxPe, setMaxPe] = useState('50');

  const loadHeatmap = (m = market, p = period) => {
    api.heatmap(m, p).then(setData).catch(() => {});
  };

  useEffect(() => {
    loadHeatmap(market, period);
  }, [market, period]);

  useEffect(() => {
    if (subMode === 'screener') {
      api
        .screener({
          market: market === '全球' ? undefined : market,
          min_roe: minRoe ? Number(minRoe) : undefined,
          max_pe: maxPe ? Number(maxPe) : undefined,
        })
        .then((res) => setScreenerRows(res.items || []))
        .catch(() => {});
    }
  }, [subMode, market, minRoe, maxPe]);

  const intradayOption = useMemo(() => {
    if (!data?.index_intraday) return {};
    const id = data.index_intraday;
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      grid: { left: 46, right: 12, top: 14, bottom: 22 },
      xAxis: { type: 'category', data: id.times, boundaryGap: false, axisLine: { lineStyle: { color: '#24344f' } }, axisLabel: { color: '#7c8da8', fontSize: 10, interval: 14 } },
      yAxis: { type: 'value', scale: true, axisLabel: { color: '#7c8da8', fontSize: 10 }, splitLine: { lineStyle: { color: '#172338' } } },
      series: [{
        type: 'line',
        data: id.values,
        showSymbol: false,
        lineStyle: { color: '#34d399', width: 1.8 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(52, 211, 153, 0.32)' },
              { offset: 1, color: 'rgba(52, 211, 153, 0.02)' },
            ],
          },
        },
      }],
    };
  }, [data]);

  const contribOption = useMemo(() => {
    if (!data?.contributions) return {};
    const items = [...data.contributions].reverse();
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      grid: { left: 72, right: 44, top: 8, bottom: 20 },
      xAxis: { type: 'value', axisLabel: { color: '#7c8da8', fontSize: 10, formatter: '{value}%' }, splitLine: { lineStyle: { color: '#172338' } } },
      yAxis: { type: 'category', data: items.map((x: any) => x.sector), axisLabel: { color: '#cbd5e1', fontSize: 10.5 }, axisLine: { show: false }, axisTick: { show: false } },
      series: [{
        type: 'bar',
        barWidth: 11,
        data: items.map((x: any) => ({
          value: x.contribution_pct,
          itemStyle: { color: x.contribution_pct >= 0 ? '#34d399' : '#f87171', borderRadius: 2 },
          label: { show: true, position: x.contribution_pct >= 0 ? 'right' : 'left', formatter: `${x.contribution_pct >= 0 ? '+' : ''}${x.contribution_pct.toFixed(2)}%`, color: x.contribution_pct >= 0 ? '#34d399' : '#f87171', fontSize: 10 },
        })),
      }],
    };
  }, [data]);

  if (!data) {
    return <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">正在加载全市场热力图...</div>;
  }

  const rightList = (() => {
    const base = [...(data.watchlist || [])];
    if (rightListTab === 'gainers') return base.sort((a, b) => b.change_pct - a.change_pct);
    if (rightListTab === 'losers') return base.sort((a, b) => a.change_pct - b.change_pct);
    return base;
  })();

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Left Sidebar (Matching Slide 5) */}
      <aside className="w-40 shrink-0 bg-[#0c1322] border-r border-[#1a263c] p-2.5 space-y-1 select-none">
        {[
          { id: 'heatmap', label: '行业热力图', icon: Flame },
          { id: 'screener', label: '股票筛选器', icon: Filter },
        ].map((item) => {
          const Icon = item.icon;
          const active = subMode === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setSubMode(item.id as any)}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs transition cursor-pointer ${
                active ? 'bg-[#1b3563] text-white font-medium border border-blue-500/30' : 'text-slate-400 hover:text-white hover:bg-[#131e33]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-blue-400' : 'text-slate-500'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}

        <div className="pt-3 px-2 text-[10.5px] text-slate-500">市场维度</div>
        {[
          { label: '市场概览', icon: Compass },
          { label: '证券热力图', icon: Grid2X2 },
          { label: '指数走势', icon: LineChart },
          { label: '板块排行', icon: BarChart3 },
          { label: '资金流向', icon: TrendingUp },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              onClick={() => setSubMode('heatmap')}
              className="w-full flex items-center gap-2 px-3 py-1.5 rounded-md text-xs text-slate-400 hover:text-slate-100 hover:bg-[#131e33] cursor-pointer"
            >
              <Icon className="w-3.5 h-3.5 text-slate-500" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </aside>

      {/* Main Grid */}
      <div className="flex-1 min-w-0 overflow-y-auto p-3 grid grid-cols-12 gap-3">
        {/* Left 9 cols: Filter Bar + Heatmap/Screener + Sector Table & Contribution */}
        <div className="col-span-12 xl:col-span-9 flex flex-col gap-3">
          {/* Filter Bar */}
          <div className="eq-card px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">市场:</span>
              {(['A股', '美股', '港股', '全球'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMarket(m)}
                  className={`px-2.5 py-1 rounded transition cursor-pointer ${
                    market === m ? 'bg-blue-600 text-white font-medium' : 'bg-[#0d1628] text-slate-400 hover:text-white border border-[#1d2b44]'
                  }`}
                >
                  {m}
                </button>
              ))}
              <span className="text-slate-600 mx-1">|</span>
              <span className="text-slate-400">区间:</span>
              {(['1日', '5日', '20日'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-2 py-1 rounded transition cursor-pointer ${
                    period === p ? 'bg-[#1a335c] text-blue-300 border border-blue-500/40' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400 tabular-nums">
              <span>更新: {data.updated_at}</span>
              <button onClick={() => loadHeatmap()} className="hover:text-blue-400 cursor-pointer">
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {subMode === 'heatmap' ? (
            <>
              {/* Treemap-style Proportional Sector Heatmap (Matching Slide 5) */}
              <div className="eq-card p-3 space-y-2.5">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {data.sectors.map((sec: any) => {
                    const secUp = sec.change_pct >= 0;
                    return (
                      <div key={sec.sector} className="bg-[#0b1220] border border-[#1d2b44] rounded-md p-2 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs px-0.5 tabular-nums">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-100">{sec.sector}</span>
                            <span className={`font-semibold ${secUp ? 'text-emerald-400' : 'text-red-400'}`}>
                              {secUp ? '+' : ''}{sec.change_pct.toFixed(2)}%
                            </span>
                          </div>
                          <span className="text-[10.5px] text-slate-400">{sec.market_cap_t.toFixed(2)} 万亿</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 flex-1">
                          {sec.stocks.map((st: any, idx: number) => (
                            <button
                              key={st.symbol}
                              onClick={() => onOpenStock(st.symbol)}
                              className={`${heatBg(st.change_pct)} border rounded p-2 text-center flex flex-col items-center justify-center transition hover:brightness-125 hover:scale-[1.01] cursor-pointer ${
                                idx === 0 && sec.stocks.length % 2 === 1 ? 'col-span-2 py-3' : 'py-2.5'
                              }`}
                            >
                              <div className="text-xs font-bold text-white tracking-wide">{st.short_code}</div>
                              <div className="text-[10px] text-white/80 truncate max-w-full">{st.name}</div>
                              <div className="text-[11.5px] font-semibold text-white tabular-nums mt-0.5">
                                {st.change_pct >= 0 ? '+' : ''}{st.change_pct.toFixed(2)}%
                              </div>
                              <div className="text-[10px] text-white/70 tabular-nums">{st.market_cap_t.toFixed(2)} 万亿</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Color Legend Scale */}
                <div className="flex flex-wrap items-center justify-center gap-1 text-[10.5px] pt-1 text-slate-300 tabular-nums">
                  <span className="text-slate-400 mr-2">区间涨跌幅:</span>
                  <span className="px-2 py-0.5 rounded bg-[#8d242e]">≤ -3.0%</span>
                  <span className="px-2 py-0.5 rounded bg-[#73262e]">-3.0% ~ -2.0%</span>
                  <span className="px-2 py-0.5 rounded bg-[#5c262d]">-2.0% ~ -1.0%</span>
                  <span className="px-2 py-0.5 rounded bg-[#253246]">-0.5% ~ +0.5%</span>
                  <span className="px-2 py-0.5 rounded bg-[#194c38]">+0.5% ~ +1.0%</span>
                  <span className="px-2 py-0.5 rounded bg-[#146441]">+1.0% ~ +2.0%</span>
                  <span className="px-2 py-0.5 rounded bg-[#117a4b]">≥ +3.0%</span>
                </div>
              </div>

              {/* Bottom Sector Table + Sector Contribution */}
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-12 lg:col-span-7 eq-card overflow-hidden">
                  <div className="eq-card-header">
                    <span className="text-xs font-semibold text-white">行业表现 · 成交额与估值</span>
                    <span className="text-[11px] text-slate-400">按涨跌幅排序</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11.5px] tabular-nums">
                      <thead>
                        <tr className="text-slate-400 border-b border-[#19263d]">
                          <th className="text-left py-2 px-3 font-medium">行业</th>
                          <th className="text-right py-2 px-2 font-medium">涨跌幅</th>
                          <th className="text-right py-2 px-2 font-medium">成交额(亿)</th>
                          <th className="text-right py-2 px-2 font-medium">PE中位数</th>
                          <th className="text-right py-2 px-2 font-medium">净流入(亿)</th>
                          <th className="text-right py-2 px-3 font-medium">市值(万亿)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.sector_table.map((r: any, i: number) => (
                          <tr key={r.sector} className="border-b border-[#141f33] hover:bg-[#152238]">
                            <td className="py-1.5 px-3 text-slate-200">
                              <span className="text-slate-500 mr-2">{i + 1}</span>
                              {r.sector}
                            </td>
                            <td className={`py-1.5 px-2 text-right font-semibold ${r.change_pct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                              {r.change_pct >= 0 ? '+' : ''}{r.change_pct.toFixed(2)}%
                            </td>
                            <td className="py-1.5 px-2 text-right text-slate-300">{r.turnover_yi.toLocaleString()}</td>
                            <td className="py-1.5 px-2 text-right text-slate-300">{r.pe_median}x</td>
                            <td className={`py-1.5 px-2 text-right ${r.net_inflow_yi >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                              {r.net_inflow_yi >= 0 ? '+' : ''}{r.net_inflow_yi}
                            </td>
                            <td className="py-1.5 px-3 text-right text-slate-200">{r.market_cap_wan_yi.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="col-span-12 lg:col-span-5 eq-card overflow-hidden">
                  <div className="eq-card-header">
                    <span className="text-xs font-semibold text-white">行业贡献 (对指数日收益)</span>
                  </div>
                  <div className="p-2">
                    <EChartBox option={contribOption} height={240} />
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* Multi-factor Stock Screener (Module 01) */
            <div className="eq-card overflow-hidden">
              <div className="eq-card-header">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-blue-400" />
                  <span className="text-xs font-semibold text-white">全市场多维度股票筛选器 ({screenerRows.length} 只命中)</span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <label className="flex items-center gap-1.5 text-slate-400">
                    ROE ≥
                    <input value={minRoe} onChange={(e) => setMinRoe(e.target.value)} className="w-14 px-2 py-0.5 rounded bg-[#0a111f] border border-[#223454] text-white tabular-nums" />%
                  </label>
                  <label className="flex items-center gap-1.5 text-slate-400">
                    PE ≤
                    <input value={maxPe} onChange={(e) => setMaxPe(e.target.value)} className="w-14 px-2 py-0.5 rounded bg-[#0a111f] border border-[#223454] text-white tabular-nums" />x
                  </label>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs tabular-nums">
                  <thead>
                    <tr className="text-slate-400 border-b border-[#19263d]">
                      <th className="text-left py-2.5 px-3">代码</th>
                      <th className="text-left py-2.5 px-2">名称</th>
                      <th className="text-left py-2.5 px-2">市场/行业</th>
                      <th className="text-right py-2.5 px-2">最新价</th>
                      <th className="text-right py-2.5 px-2">涨跌幅</th>
                      <th className="text-right py-2.5 px-2">PE (TTM)</th>
                      <th className="text-right py-2.5 px-2">ROE</th>
                      <th className="text-right py-2.5 px-2">股息率</th>
                      <th className="text-right py-2.5 px-3">营收同比</th>
                    </tr>
                  </thead>
                  <tbody>
                    {screenerRows.map((s) => (
                      <tr key={s.symbol} onClick={() => onOpenStock(s.symbol)} className="border-b border-[#141f33] hover:bg-[#16233a] cursor-pointer">
                        <td className="py-2 px-3 font-mono text-blue-300">{s.symbol}</td>
                        <td className="py-2 px-2 text-white font-medium">{s.name}</td>
                        <td className="py-2 px-2 text-slate-400">{s.market} · {s.sector}</td>
                        <td className="py-2 px-2 text-right text-slate-100">{s.price.toFixed(2)}</td>
                        <td className={`py-2 px-2 text-right font-medium ${s.change_pct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {s.change_pct >= 0 ? '+' : ''}{s.change_pct.toFixed(2)}%
                        </td>
                        <td className="py-2 px-2 text-right text-slate-200">{s.pe_ttm.toFixed(1)}x</td>
                        <td className="py-2 px-2 text-right text-blue-300 font-medium">{s.roe.toFixed(1)}%</td>
                        <td className="py-2 px-2 text-right text-slate-300">{s.dividend_yield.toFixed(2)}%</td>
                        <td className={`py-2 px-3 text-right ${s.rev_yoy >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {s.rev_yoy >= 0 ? '+' : ''}{s.rev_yoy.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Right 3 Columns: Index Intraday + Watchlist Ranking (Matching Slide 5) */}
        <div className="col-span-12 xl:col-span-3 flex flex-col gap-3">
          <div className="eq-card p-3 space-y-2 tabular-nums">
            <div className="flex items-center justify-between text-xs border-b border-[#1a273e] pb-2">
              <span className="font-semibold text-white">指数走势</span>
              <span className="text-[11px] text-slate-400">{data.index_intraday.short}</span>
            </div>
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs text-slate-300">{data.index_intraday.name}</div>
                <div className="text-2xl font-bold text-emerald-400 mt-0.5">
                  {data.index_intraday.last.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
                <div className="text-xs text-emerald-400">
                  +{data.index_intraday.change.toFixed(2)} (+{data.index_intraday.change_pct.toFixed(2)}%)
                </div>
              </div>
              <div className="text-[11px] text-slate-400 space-y-0.5 text-right">
                <div>今开 <span className="text-slate-200 ml-1">{data.index_intraday.open.toFixed(2)}</span></div>
                <div>最高 <span className="text-slate-200 ml-1">{data.index_intraday.high.toFixed(2)}</span></div>
                <div>最低 <span className="text-slate-200 ml-1">{data.index_intraday.low.toFixed(2)}</span></div>
                <div>成交 <span className="text-slate-200 ml-1">{data.index_intraday.turnover}</span></div>
              </div>
            </div>
            <EChartBox option={intradayOption} height={165} />
          </div>

          <div className="eq-card overflow-hidden flex-1">
            <div className="eq-card-header">
              <div className="flex items-center gap-3 text-xs">
                {[
                  { id: 'watch', label: '自选监控' },
                  { id: 'gainers', label: '涨幅榜' },
                  { id: 'losers', label: '跌幅榜' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setRightListTab(t.id as any)}
                    className={`cursor-pointer ${rightListTab === t.id ? 'text-blue-400 font-semibold' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <table className="w-full text-[11.5px] tabular-nums">
              <thead>
                <tr className="text-slate-500 border-b border-[#19263d]">
                  <th className="text-left py-1.5 px-3 font-normal">代码</th>
                  <th className="text-left py-1.5 px-1 font-normal">名称</th>
                  <th className="text-right py-1.5 px-2 font-normal">最新价</th>
                  <th className="text-right py-1.5 px-3 font-normal">涨跌幅</th>
                </tr>
              </thead>
              <tbody>
                {rightList.map((s: any) => (
                  <tr
                    key={s.symbol}
                    onClick={() => onOpenStock(s.symbol)}
                    className="border-b border-[#141f33] last:border-0 hover:bg-[#172640] cursor-pointer transition"
                  >
                    <td className="py-2 px-3 font-mono font-semibold text-blue-300">{s.short_code}</td>
                    <td className="py-2 px-1 text-slate-200 truncate max-w-[85px]">{s.name}</td>
                    <td className="py-2 px-2 text-right text-slate-100">{s.price.toFixed(2)}</td>
                    <td className={`py-2 px-3 text-right font-semibold ${s.change_pct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {s.change_pct >= 0 ? '+' : ''}{s.change_pct.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
