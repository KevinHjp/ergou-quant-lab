import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart2,
  CandlestickChart,
  CheckCircle2,
  Compass,
  FlaskConical,
  Layers,
  Plus,
  Shield,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { EChartBox } from '../components/EChartBox';
import type { NavTab } from '../components/LayoutShell';

interface StockResearchViewProps {
  symbol: string;
  onSelectSymbol: (sym: string) => void;
  onNavigate: (tab: NavTab) => void;
}

const TIMEFRAMES = [
  { id: '1m', label: '1分' },
  { id: '5m', label: '5分' },
  { id: '15m', label: '15分' },
  { id: '30m', label: '30分' },
  { id: '1h', label: '1小时' },
  { id: '4h', label: '4小时' },
  { id: '1D', label: '日' },
  { id: '1W', label: '周' },
  { id: '1M', label: '月' },
];

const QUICK_WATCH = ['AAPL.US', 'NVDA.US', 'MSFT.US', 'META.US', 'TSLA.US', 'NFLX.US', '600519.SH', '300750.SZ', '000858.SZ', '0700.HK'];

export const StockResearchView: React.FC<StockResearchViewProps> = ({
  symbol,
  onSelectSymbol,
  onNavigate,
}) => {
  const [openTabs, setOpenTabs] = useState<string[]>(['AAPL.US', 'TSLA.US', '600519.SH']);
  const [timeframe, setTimeframe] = useState('1D');
  const [showBoll, setShowBoll] = useState(true);
  const [showMA, setShowMA] = useState(true);
  const [detail, setDetail] = useState<any>(null);
  const [watchlist, setWatchlist] = useState<any[]>([]);
  const [bottomTab, setBottomTab] = useState<'overview' | 'financials' | 'analyst' | 'events'>('overview');

  // Quick Order Ticket State
  const [orderType, setOrderType] = useState<'LIMIT' | 'MARKET' | 'COND'>('LIMIT');
  const [orderPrice, setOrderPrice] = useState('');
  const [orderQty, setOrderQty] = useState('10');
  const [orderToast, setOrderToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!openTabs.includes(symbol)) {
      setOpenTabs((prev) => [...prev.slice(-4), symbol]);
    }
  }, [symbol]);

  useEffect(() => {
    api.stockDetail(symbol, timeframe).then((res) => {
      setDetail(res);
      setOrderPrice(res.security.price.toFixed(2));
    });
  }, [symbol, timeframe]);

  useEffect(() => {
    api.screener({}).then((res) => {
      const all = res.items || [];
      setWatchlist(all.filter((s: any) => QUICK_WATCH.includes(s.symbol)));
    });
  }, []);

  const klineOption = useMemo(() => {
    if (!detail?.bars) return {};
    const bars = detail.bars;
    const dates = bars.map((b: any) => b.date);
    const ohlc = bars.map((b: any) => [b.open, b.close, b.low, b.high]);
    const vols = bars.map((b: any) => ({
      value: b.volume,
      itemStyle: { color: b.close >= b.open ? 'rgba(16, 185, 129, 0.72)' : 'rgba(239, 68, 68, 0.72)' },
    }));
    const macdHist = bars.map((b: any) => ({
      value: b.macd_hist,
      itemStyle: { color: b.macd_hist >= 0 ? 'rgba(16, 185, 129, 0.8)' : 'rgba(239, 68, 68, 0.8)' },
    }));

    const series: any[] = [
      {
        name: detail.security.short_code,
        type: 'candlestick',
        xAxisIndex: 0,
        yAxisIndex: 0,
        data: ohlc,
        itemStyle: {
          color: '#10b981',
          color0: '#ef4444',
          borderColor: '#10b981',
          borderColor0: '#ef4444',
        },
      },
      {
        name: '成交量',
        type: 'bar',
        xAxisIndex: 1,
        yAxisIndex: 1,
        data: vols,
      },
      {
        name: 'MACD柱',
        type: 'bar',
        xAxisIndex: 2,
        yAxisIndex: 2,
        data: macdHist,
      },
      {
        name: 'DIF',
        type: 'line',
        xAxisIndex: 2,
        yAxisIndex: 2,
        data: bars.map((b: any) => b.macd_dif),
        showSymbol: false,
        lineStyle: { color: '#3b82f6', width: 1.2 },
      },
      {
        name: 'DEA',
        type: 'line',
        xAxisIndex: 2,
        yAxisIndex: 2,
        data: bars.map((b: any) => b.macd_dea),
        showSymbol: false,
        lineStyle: { color: '#f59e0b', width: 1.2 },
      },
      {
        name: 'RSI(14)',
        type: 'line',
        xAxisIndex: 3,
        yAxisIndex: 3,
        data: bars.map((b: any) => b.rsi14),
        showSymbol: false,
        lineStyle: { color: '#a78bfa', width: 1.4 },
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { type: 'dashed', color: '#334155' },
          data: [{ yAxis: 70 }, { yAxis: 30 }],
        },
      },
    ];

    if (showMA) {
      series.push(
        { name: 'MA20', type: 'line', xAxisIndex: 0, yAxisIndex: 0, data: bars.map((b: any) => b.ma20), showSymbol: false, lineStyle: { color: '#60a5fa', width: 1.2 } },
        { name: 'MA60', type: 'line', xAxisIndex: 0, yAxisIndex: 0, data: bars.map((b: any) => b.ma60), showSymbol: false, lineStyle: { color: '#fbbf24', width: 1.1 } },
        { name: 'MA120', type: 'line', xAxisIndex: 0, yAxisIndex: 0, data: bars.map((b: any) => b.ma120), showSymbol: false, lineStyle: { color: '#c084fc', width: 1.0 } },
      );
    }

    if (showBoll) {
      series.push(
        { name: 'BOLL上轨', type: 'line', xAxisIndex: 0, yAxisIndex: 0, data: bars.map((b: any) => b.bb_upper), showSymbol: false, lineStyle: { color: 'rgba(96,165,250,0.45)', width: 1, type: 'dashed' } },
        { name: 'BOLL下轨', type: 'line', xAxisIndex: 0, yAxisIndex: 0, data: bars.map((b: any) => b.bb_lower), showSymbol: false, lineStyle: { color: 'rgba(96,165,250,0.45)', width: 1, type: 'dashed' } },
      );
    }

    return {
      backgroundColor: 'transparent',
      animation: false,
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross', lineStyle: { color: '#64748b', type: 'dashed' }, crossStyle: { color: '#64748b' } },
        backgroundColor: 'rgba(13, 21, 38, 0.96)',
        borderColor: '#283d63',
        textStyle: { color: '#e2e8f0', fontSize: 11 },
      },
      axisPointer: { link: [{ xAxisIndex: 'all' }] },
      dataZoom: [
        { type: 'inside', xAxisIndex: [0, 1, 2, 3], start: 45, end: 100 },
      ],
      grid: [
        { left: 12, right: 56, top: 14, height: '48%' },
        { left: 12, right: 56, top: '65%', height: '10%' },
        { left: 12, right: 56, top: '77%', height: '10%' },
        { left: 12, right: 56, top: '89%', height: '9%' },
      ],
      xAxis: [0, 1, 2, 3].map((idx) => ({
        type: 'category',
        gridIndex: idx,
        data: dates,
        boundaryGap: true,
        axisLine: { lineStyle: { color: '#1e2c45' } },
        axisLabel: { show: idx === 3, color: '#7c8da8', fontSize: 10 },
        axisTick: { show: false },
      })),
      yAxis: [
        { gridIndex: 0, position: 'right', scale: true, axisLabel: { color: '#8fa3c4', fontSize: 10 }, splitLine: { lineStyle: { color: '#152035' } } },
        { gridIndex: 1, position: 'right', splitNumber: 2, axisLabel: { color: '#7c8da8', fontSize: 9, formatter: (v: number) => `${(v / 1e6).toFixed(0)}M` }, splitLine: { show: false } },
        { gridIndex: 2, position: 'right', splitNumber: 2, axisLabel: { color: '#7c8da8', fontSize: 9 }, splitLine: { lineStyle: { color: '#152035' } } },
        { gridIndex: 3, position: 'right', min: 15, max: 85, splitNumber: 2, axisLabel: { color: '#7c8da8', fontSize: 9 }, splitLine: { lineStyle: { color: '#152035' } } },
      ],
      series,
    };
  }, [detail, showMA, showBoll]);

  const handleOrder = async (side: 'BUY' | 'SELL') => {
    const qty = Number(orderQty);
    const px = Number(orderPrice);
    if (!qty || qty <= 0) return;
    setSubmitting(true);
    setOrderToast(null);
    try {
      const res = await api.placeOrder({
        symbol,
        side,
        quantity: qty,
        order_type: orderType,
        price: orderType === 'MARKET' ? undefined : px,
        strategy_name: '个股研究快捷下单',
      });
      setOrderToast({ ok: true, text: res.message });
    } catch (err: any) {
      setOrderToast({ ok: false, text: err.message || '委托失败' });
    } finally {
      setSubmitting(false);
    }
  };

  if (!detail) {
    return <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">正在加载个股 K 线与财务数据...</div>;
  }

  const sec = detail.security;
  const lastBar = detail.bars[detail.bars.length - 1];
  const up = sec.change_pct >= 0;
  const estAmt = (Number(orderPrice) || sec.price) * (Number(orderQty) || 0);

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Left Research Sidebar (Matching Slide 2) */}
      <aside className="w-40 shrink-0 bg-[#0c1322] border-r border-[#1a263c] p-2.5 flex flex-col justify-between select-none">
        <div className="space-y-1">
          <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">研究工作台</div>
          {[
            { label: '市场总览', icon: Compass, tab: 'market' as NavTab, active: false },
            { label: '个股分析', icon: CandlestickChart, tab: 'stock' as NavTab, active: true },
            { label: '因子研究', icon: FlaskConical, tab: 'research' as NavTab, active: false },
            { label: '策略回测', icon: BarChart2, tab: 'research' as NavTab, active: false },
            { label: '组合分析', icon: Layers, tab: 'risk' as NavTab, active: false },
            { label: '风险归因', icon: Shield, tab: 'risk' as NavTab, active: false },
            { label: '交易执行', icon: Activity, tab: 'trading' as NavTab, active: false },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                onClick={() => onNavigate(item.tab)}
                className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-xs transition cursor-pointer ${
                  item.active ? 'bg-[#1b3563] text-white font-medium border border-blue-500/30' : 'text-slate-400 hover:text-white hover:bg-[#131e33]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${item.active ? 'text-blue-400' : 'text-slate-500'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="text-[11px] text-slate-500 px-2 pt-2 border-t border-[#1a263c]">
          工作区: <span className="text-slate-300">研究-默认</span>
        </div>
      </aside>

      {/* Main K-Line & Fundamentals + Right Watchlist/Order Ticket */}
      <div className="flex-1 min-w-0 flex overflow-hidden">
        {/* Center Column */}
        <div className="flex-1 min-w-0 flex flex-col overflow-y-auto p-2.5 gap-2.5">
          {/* Symbol Tabs Bar */}
          <div className="flex items-center gap-1 border-b border-[#1c2940] pb-1.5">
            {openTabs.map((t) => (
              <div
                key={t}
                onClick={() => onSelectSymbol(t)}
                className={`flex items-center gap-2 px-3 py-1 rounded-t-md text-xs cursor-pointer transition ${
                  t === symbol
                    ? 'bg-[#152440] text-white font-semibold border border-b-0 border-[#28406b]'
                    : 'bg-[#0d1525] text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{t.split('.')[0]}</span>
                {openTabs.length > 1 && (
                  <X
                    className="w-3 h-3 text-slate-500 hover:text-white"
                    onClick={(e) => {
                      e.stopPropagation();
                      const next = openTabs.filter((x) => x !== t);
                      setOpenTabs(next);
                      if (t === symbol && next[0]) onSelectSymbol(next[0]);
                    }}
                  />
                )}
              </div>
            ))}
            <button
              onClick={() => {
                const candidate = QUICK_WATCH.find((w) => !openTabs.includes(w));
                if (candidate) {
                  setOpenTabs([...openTabs, candidate]);
                  onSelectSymbol(candidate);
                }
              }}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
              title="新增标的标签"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* K-Line Workstation Card */}
          <div className="eq-card flex flex-col overflow-hidden">
            {/* Ticker Header */}
            <div className="px-3.5 py-2 border-b border-[#1b2942] flex flex-wrap items-center justify-between gap-2 tabular-nums">
              <div className="flex items-baseline gap-2.5">
                <span className="text-base font-bold text-white">{sec.short_code}</span>
                <span className="text-sm text-slate-300">{sec.name}</span>
                <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-[#182640] text-slate-400">{sec.exchange}</span>
                <span className="text-lg font-bold text-white ml-2">{sec.price.toFixed(2)}</span>
                <span className={`text-xs font-semibold ${up ? 'text-emerald-400' : 'text-red-400'}`}>
                  {up ? '+' : ''}{(sec.price * sec.change_pct / 100).toFixed(2)} ({up ? '+' : ''}{sec.change_pct.toFixed(2)}%)
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                开 {lastBar.open} · 高 {lastBar.high} · 低 {lastBar.low} · 收 {lastBar.close} · RSI(14) <span className="text-purple-400">{lastBar.rsi14}</span>
              </div>
            </div>

            {/* Timeframe & Indicator Toolbar */}
            <div className="px-3 py-1.5 border-b border-[#18253c] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1">
                {TIMEFRAMES.map((tf) => (
                  <button
                    key={tf.id}
                    onClick={() => setTimeframe(tf.id)}
                    className={`px-2 py-0.5 rounded transition cursor-pointer ${
                      timeframe === tf.id ? 'bg-blue-600 text-white font-medium' : 'text-slate-400 hover:text-white hover:bg-[#16233a]'
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  onClick={() => setShowMA((v) => !v)}
                  className={`px-2 py-0.5 rounded border cursor-pointer ${
                    showMA ? 'bg-blue-500/15 border-blue-500/40 text-blue-300' : 'border-[#1f2e48] text-slate-500'
                  }`}
                >
                  MA (20/60/120)
                </button>
                <button
                  onClick={() => setShowBoll((v) => !v)}
                  className={`px-2 py-0.5 rounded border cursor-pointer ${
                    showBoll ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300' : 'border-[#1f2e48] text-slate-500'
                  }`}
                >
                  BOLL (20,2)
                </button>
                <span className="text-slate-500">MACD(12,26,9) · RSI(14)</span>
              </div>
            </div>

            {/* Multi-Pane ECharts K-Line */}
            <div className="p-1">
              <EChartBox option={klineOption} height={440} />
            </div>
          </div>

          {/* Bottom Fundamentals / Financials / Analyst / Events Card */}
          <div className="eq-card overflow-hidden">
            <div className="eq-card-header">
              <div className="flex items-center gap-5 text-xs">
                {[
                  { id: 'overview', label: '概览' },
                  { id: 'financials', label: '财务' },
                  { id: 'analyst', label: '估值与分析师' },
                  { id: 'events', label: '事件与分红' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setBottomTab(t.id as any)}
                    className={`pb-1 -mb-2.5 border-b-2 cursor-pointer ${
                      bottomTab === t.id ? 'border-blue-500 text-white font-semibold' : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-3.5 text-xs tabular-nums">
              {bottomTab === 'overview' && (
                <div className="grid grid-cols-12 gap-4">
                  <div className="col-span-12 lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                      <div className="text-slate-400 text-[11px]">总市值</div>
                      <div className="text-sm font-semibold text-white mt-1">{detail.fundamentals.market_cap_display}</div>
                    </div>
                    <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                      <div className="text-slate-400 text-[11px]">TTM / 预测市盈率</div>
                      <div className="text-sm font-semibold text-white mt-1">{sec.pe_ttm}x / {sec.pe_fwd}x</div>
                    </div>
                    <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                      <div className="text-slate-400 text-[11px]">ROE / 股息率</div>
                      <div className="text-sm font-semibold text-blue-300 mt-1">{sec.roe}% · {detail.fundamentals.dividend_yield}</div>
                    </div>
                    <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                      <div className="text-slate-400 text-[11px]">近12月营收 (同比)</div>
                      <div className="text-sm font-semibold text-emerald-400 mt-1">
                        {detail.fundamentals.revenue_ttm_display} ({sec.rev_yoy >= 0 ? '+' : ''}{sec.rev_yoy}%)
                      </div>
                    </div>
                  </div>
                  <div className="col-span-12 lg:col-span-4 bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                    <div className="text-slate-400 text-[11px] mb-1">公司简介</div>
                    <p className="text-slate-300 leading-relaxed text-[11.5px]">{detail.fundamentals.profile}</p>
                  </div>
                </div>
              )}

              {bottomTab === 'financials' && (
                <div className="grid grid-cols-4 gap-3">
                  {detail.fundamentals.quarterly_financials.map((q: any) => (
                    <div key={q.quarter} className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5 space-y-1">
                      <div className="font-semibold text-blue-300">{q.quarter}</div>
                      <div className="flex justify-between"><span className="text-slate-400">营收</span><span>{q.revenue} B</span></div>
                      <div className="flex justify-between"><span className="text-slate-400">净利润</span><span className="text-emerald-400">{q.net_income} B</span></div>
                      <div className="flex justify-between"><span className="text-slate-400">毛利率</span><span>{q.gross_margin}%</span></div>
                    </div>
                  ))}
                </div>
              )}

              {bottomTab === 'analyst' && (
                <div className="grid grid-cols-4 gap-3">
                  <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                    <div className="text-slate-400">一致评级</div>
                    <div className="text-base font-bold text-emerald-400 mt-1">{detail.fundamentals.analyst_consensus.rating}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">买入 {detail.fundamentals.analyst_consensus.buy} / 持有 {detail.fundamentals.analyst_consensus.hold} / 卖出 {detail.fundamentals.analyst_consensus.sell}</div>
                  </div>
                  <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                    <div className="text-slate-400">一致目标价</div>
                    <div className="text-base font-bold text-white mt-1">{detail.fundamentals.analyst_consensus.target_mean}</div>
                  </div>
                  <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                    <div className="text-slate-400">最高目标价</div>
                    <div className="text-base font-bold text-emerald-400 mt-1">{detail.fundamentals.analyst_consensus.target_high}</div>
                  </div>
                  <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
                    <div className="text-slate-400">最低目标价</div>
                    <div className="text-base font-bold text-amber-400 mt-1">{detail.fundamentals.analyst_consensus.target_low}</div>
                  </div>
                </div>
              )}

              {bottomTab === 'events' && (
                <div className="space-y-1.5">
                  {detail.fundamentals.events.map((ev: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between bg-[#0b1220] border border-[#1a273e] rounded px-3 py-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-slate-500 font-mono">{ev.date}</span>
                        <span className="px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 text-[10.5px]">{ev.type}</span>
                        <span className="text-slate-200">{ev.title}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Panel: Watchlist + Live Paper Order Ticket (Matching Slide 2) */}
        <aside className="w-72 shrink-0 border-l border-[#1a263c] bg-[#0c1322] p-2.5 flex flex-col gap-2.5 overflow-y-auto">
          {/* Watchlist */}
          <div className="eq-card overflow-hidden">
            <div className="eq-card-header">
              <span className="text-xs font-semibold text-white">自选 · 全球核心</span>
              <span className="text-[10.5px] text-slate-400">点击切换K线</span>
            </div>
            <div className="max-h-64 overflow-y-auto">
              <table className="w-full text-[11.5px] tabular-nums">
                <tbody>
                  {watchlist.map((w) => (
                    <tr
                      key={w.symbol}
                      onClick={() => onSelectSymbol(w.symbol)}
                      className={`border-b border-[#141f33] last:border-0 cursor-pointer transition ${
                        w.symbol === symbol ? 'bg-[#193055]' : 'hover:bg-[#142038]'
                      }`}
                    >
                      <td className="py-1.5 px-2.5">
                        <div className="font-mono font-semibold text-white">{w.short_code}</div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[90px]">{w.name}</div>
                      </td>
                      <td className="py-1.5 px-2 text-right text-slate-200">{w.price.toFixed(2)}</td>
                      <td className={`py-1.5 px-2.5 text-right font-medium ${w.change_pct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {w.change_pct >= 0 ? '+' : ''}{w.change_pct.toFixed(2)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Live Paper Trading Order Ticket */}
          <div className="eq-card p-3 space-y-3 tabular-nums">
            <div className="flex items-center justify-between border-b border-[#1a273e] pb-2">
              <span className="text-xs font-semibold text-white">快捷模拟交易</span>
              <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">模拟盘实时撮合</span>
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <span className="font-bold text-white text-sm">{sec.short_code}</span>
                <span className="text-[11px] text-slate-400">{sec.exchange}</span>
              </div>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-xl font-bold text-white">{sec.price.toFixed(2)}</span>
                <span className={`text-xs ${up ? 'text-emerald-400' : 'text-red-400'}`}>
                  {up ? '+' : ''}{sec.change_pct.toFixed(2)}%
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                <span>买一 <span className="text-emerald-400">{detail.bid1.price}</span> × {detail.bid1.size}</span>
                <span>卖一 <span className="text-red-400">{detail.ask1.price}</span> × {detail.ask1.size}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 bg-[#0b1220] p-0.5 rounded-md border border-[#1d2b44] text-[11px]">
              {[
                { id: 'LIMIT', label: '限价' },
                { id: 'MARKET', label: '市价' },
                { id: 'COND', label: '条件' },
              ].map((o) => (
                <button
                  key={o.id}
                  onClick={() => setOrderType(o.id as any)}
                  className={`py-1 rounded transition cursor-pointer ${
                    orderType === o.id ? 'bg-blue-600 text-white font-medium' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 w-10">价格</span>
                <div className="flex-1 flex items-center bg-[#0a111f] border border-[#223454] rounded px-2.5 py-1.5">
                  <input
                    disabled={orderType === 'MARKET'}
                    value={orderType === 'MARKET' ? '市价即时成交' : orderPrice}
                    onChange={(e) => setOrderPrice(e.target.value)}
                    className="w-full bg-transparent text-white text-right focus:outline-none"
                  />
                  <span className="text-[10.5px] text-slate-500 ml-1.5">{sec.currency}</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 w-10">数量</span>
                <div className="flex-1 flex items-center bg-[#0a111f] border border-[#223454] rounded px-2.5 py-1.5">
                  <input
                    type="number"
                    min="1"
                    value={orderQty}
                    onChange={(e) => setOrderQty(e.target.value)}
                    className="w-full bg-transparent text-white text-right focus:outline-none"
                  />
                  <span className="text-[10.5px] text-slate-500 ml-1.5">股</span>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                {[5, 10, 50, 100].map((q) => (
                  <button
                    key={q}
                    onClick={() => setOrderQty(String(q))}
                    className="py-1 rounded bg-[#141f35] hover:bg-[#1c2d4d] text-[11px] text-slate-300 border border-[#223454] cursor-pointer"
                  >
                    {q}股
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1 border-t border-[#1b2942]">
              <span className="text-slate-400">预计金额</span>
              <span className="text-white font-semibold">
                {estAmt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {sec.currency}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={submitting}
                onClick={() => handleOrder('BUY')}
                className="py-2 rounded-md bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition cursor-pointer disabled:opacity-50"
              >
                买入
              </button>
              <button
                disabled={submitting}
                onClick={() => handleOrder('SELL')}
                className="py-2 rounded-md bg-[#26354d] hover:bg-rose-600 text-slate-100 font-semibold text-xs transition cursor-pointer disabled:opacity-50"
              >
                卖出
              </button>
            </div>

            {orderToast && (
              <div
                className={`p-2 rounded text-[11px] flex items-start gap-1.5 ${
                  orderToast.ok
                    ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-300'
                    : 'bg-rose-500/15 border border-rose-500/35 text-rose-300'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{orderToast.text}</span>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
