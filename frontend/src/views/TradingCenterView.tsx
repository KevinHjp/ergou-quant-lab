import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ClipboardList,
  OctagonAlert,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  Terminal,
} from 'lucide-react';
import { api } from '../api/client';
import { EChartBox } from '../components/EChartBox';

interface TradingCenterViewProps {
  onOpenStock: (symbol: string) => void;
}

const MiniSparkline: React.FC<{ data: number[]; positive: boolean }> = ({ data, positive }) => {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data
    .map((v, i) => `${(i / Math.max(data.length - 1, 1)) * 100},${30 - ((v - min) / span) * 26}`)
    .join(' ');
  const stroke = positive ? '#34d399' : '#f87171';
  return (
    <svg viewBox="0 0 100 32" className="w-full h-9 overflow-visible">
      <polyline fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  );
};

export const TradingCenterView: React.FC<TradingCenterViewProps> = ({ onOpenStock }) => {
  const [data, setData] = useState<any>(null);
  const [tableTab, setTableTab] = useState<'positions' | 'orders' | 'plans'>('positions');
  const [marketFilter, setMarketFilter] = useState('全部市场');
  const [toast, setToast] = useState<string | null>(null);

  const load = () => {
    api.tradingCenter().then(setData).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const navOption = useMemo(() => {
    if (!data?.nav_chart) return {};
    const nc = data.nav_chart;
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0f172a', borderColor: '#253654', textStyle: { color: '#e2e8f0', fontSize: 11 } },
      legend: { top: 0, textStyle: { color: '#94a3b8', fontSize: 10.5 }, data: ['组合净值', '基准(中证800)'] },
      grid: { left: 42, right: 18, top: 28, bottom: 22 },
      xAxis: { type: 'category', data: nc.dates, boundaryGap: false, axisLine: { lineStyle: { color: '#24344f' } }, axisLabel: { color: '#7c8da8', fontSize: 10 } },
      yAxis: { type: 'value', min: 0.92, max: 1.13, axisLabel: { color: '#7c8da8', fontSize: 10 }, splitLine: { lineStyle: { color: '#172338' } } },
      series: [
        {
          name: '组合净值',
          type: 'line',
          data: nc.nav,
          showSymbol: false,
          lineStyle: { color: '#3b82f6', width: 2.2 },
          areaStyle: {
            color: {
              type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(59,130,246,0.34)' },
                { offset: 1, color: 'rgba(59,130,246,0.03)' },
              ],
            },
          },
        },
        {
          name: '基准(中证800)',
          type: 'line',
          data: nc.benchmark,
          showSymbol: false,
          lineStyle: { color: '#94a3b8', width: 1.4, type: 'dashed' },
        },
      ],
    };
  }, [data]);

  const handleToggleMaster = async () => {
    if (!data) return;
    const res = await api.toggleMaster({ enabled: !data.auto_trading_enabled, emergency_stop: false });
    setToast(res.message);
    load();
  };

  const handleEmergencyStop = async () => {
    if (!data) return;
    const res = await api.toggleMaster({ emergency_stop: !data.emergency_stopped });
    setToast(res.message);
    load();
  };

  const handleToggleStrategy = async (id: string) => {
    await api.toggleStrategy(id);
    load();
  };

  const handleExecutePlan = async (plan: any) => {
    try {
      const res = await api.placeOrder({
        symbol: plan.symbol,
        side: plan.action,
        quantity: plan.qty,
        order_type: 'MARKET',
        strategy_name: plan.strategy,
      });
      setToast(res.message);
      load();
    } catch (e: any) {
      setToast(`执行失败: ${e.message}`);
    }
  };

  if (!data) {
    return <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">正在连接自动交易指挥中心...</div>;
  }

  const k = data.account_kpis;
  const filteredPositions = data.positions.filter((p: any) => marketFilter === '全部市场' || p.market === marketFilter);
  const healthScore = data.system_health.score;

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Left Sidebar (Matching Slide 6) */}
      <aside className="w-44 shrink-0 bg-[#0c1322] border-r border-[#1a263c] p-2.5 flex flex-col justify-between select-none">
        <div className="space-y-1">
          <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">交易执行</div>
          {[
            { id: 'positions', label: '自动交易指挥中心', icon: Activity },
            { id: 'orders', label: '委托与成交回报', icon: ClipboardList },
            { id: 'plans', label: '调仓交易计划审批', icon: CheckCircle2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = tableTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTableTab(item.id as any)}
                className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-xs transition cursor-pointer ${
                  active ? 'bg-[#1b3563] text-white font-medium border border-blue-500/30' : 'text-slate-400 hover:text-white hover:bg-[#131e33]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-blue-400' : 'text-slate-500'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-2.5 rounded-md bg-[#0e1729] border border-[#1c2b46] text-[11px] space-y-1">
          <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400" /> 交易系统在线
          </div>
          <div className="text-slate-500 tabular-nums">{data.updated_at}</div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 overflow-y-auto p-3 grid grid-cols-12 gap-3">
        {/* Left & Center 9 Columns */}
        <div className="col-span-12 xl:col-span-9 flex flex-col gap-3">
          {/* Account KPIs + Master Control Buttons (Matching Slide 6) */}
          <div className="eq-card p-3 flex flex-wrap items-center justify-between gap-3 tabular-nums">
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <div className="text-[11px] text-slate-400">账户总资产 (人民币)</div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl font-bold text-white">{k.total_assets_cny.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</span>
                  <span className={`text-xs font-semibold ${k.cum_return_pct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {k.cum_pnl_cny >= 0 ? '+' : ''}{k.cum_pnl_cny.toFixed(2)} ({k.cum_return_pct >= 0 ? '+' : ''}{k.cum_return_pct}%)
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">日内盈亏</div>
                <div className={`text-base font-bold mt-1 ${k.daily_pnl_cny >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {k.daily_pnl_cny >= 0 ? '+' : ''}{k.daily_pnl_cny.toLocaleString('zh-CN', { minimumFractionDigits: 2 })} ({k.daily_return_pct >= 0 ? '+' : ''}{k.daily_return_pct}%)
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">持仓市值</div>
                <div className="text-base font-bold text-white mt-1">{k.holdings_mv_cny.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">可用资金</div>
                <div className="text-base font-bold text-white mt-1">{k.available_cash_cny.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">杠杆率</div>
                <div className="text-base font-bold text-white mt-1">{k.leverage.toFixed(2)}×</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleToggleMaster}
                className={`px-4 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  data.auto_trading_enabled && !data.emergency_stopped
                    ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/20'
                    : 'bg-[#1a2740] hover:bg-[#233454] text-slate-200 border border-[#2c4066]'
                }`}
              >
                {data.auto_trading_enabled && !data.emergency_stopped ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {data.auto_trading_enabled && !data.emergency_stopped ? '自动交易运行中' : '已暂停自动交易'}
              </button>
              <button
                onClick={handleEmergencyStop}
                className={`px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  data.emergency_stopped
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-rose-600/20 hover:bg-rose-600/35 text-rose-300 border border-rose-500/40'
                }`}
              >
                <OctagonAlert className="w-3.5 h-3.5" />
                {data.emergency_stopped ? '解除停单' : '紧急停单'}
              </button>
            </div>
          </div>

          {toast && (
            <div className="px-3.5 py-2 rounded-md bg-blue-500/15 border border-blue-500/35 text-xs text-blue-200 flex items-center justify-between">
              <span>{toast}</span>
              <button onClick={() => setToast(null)} className="text-slate-400 hover:text-white cursor-pointer">×</button>
            </div>
          )}

          {/* 5 Strategy Running Cards (Matching Slide 6) */}
          <div className="eq-card p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-3">
                <span className="font-semibold text-white">策略运行状态 ({data.strategy_counts.total})</span>
                <span className="text-emerald-400">运行中 {data.strategy_counts.running}</span>
                <span className="text-slate-400">暂停 {data.strategy_counts.paused}</span>
                <span className="text-slate-500">异常 {data.strategy_counts.error}</span>
              </div>
              <button onClick={load} className="text-slate-400 hover:text-blue-400 cursor-pointer"><RefreshCw className="w-3.5 h-3.5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 tabular-nums">
              {data.strategies.map((s: any) => {
                const running = s.status === 'running';
                const pos = s.daily_return >= 0;
                return (
                  <div key={s.id} className="bg-[#0b1220] border border-[#1d2c46] rounded-lg p-2.5 flex flex-col justify-between gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white flex items-center gap-1.5 truncate">
                        <span className={`w-1.5 h-1.5 rounded-full ${running ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                        {s.name}
                      </span>
                      <button
                        onClick={() => handleToggleStrategy(s.id)}
                        className={`text-[10px] px-1.5 py-0.5 rounded border cursor-pointer ${
                          running
                            ? 'bg-blue-500/15 border-blue-500/35 text-blue-300 hover:bg-blue-500/25'
                            : 'bg-slate-700/40 border-slate-600 text-slate-400 hover:text-white'
                        }`}
                      >
                        {running ? '运行中' : '已暂停'}
                      </button>
                    </div>
                    <div className="text-[10.5px] text-slate-400">{s.market_tag} · {s.style_tag}</div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className={`text-base font-bold ${pos ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {pos ? '+' : ''}{s.daily_return.toFixed(2)}%
                        </div>
                        <div className="text-[10px] text-slate-500">日收益</div>
                      </div>
                      <div className="w-20">
                        <MiniSparkline data={s.sparkline} positive={pos} />
                      </div>
                    </div>
                    <div className="flex justify-between text-[10.5px] text-slate-400 pt-1 border-t border-[#162238]">
                      <span>年化 <strong className="text-slate-200">{s.annual_return}%</strong></span>
                      <span>回撤 <strong className="text-slate-200">{s.max_drawdown}%</strong></span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center 6M Portfolio NAV Chart + Right Metrics */}
          <div className="eq-card overflow-hidden">
            <div className="eq-card-header">
              <span className="text-xs font-semibold text-white">组合净值走势 (实盘模拟净值 vs 中证800)</span>
              <span className="text-[11px] text-emerald-400 tabular-nums">超额收益 +{data.nav_chart.metrics.excess_return}%</span>
            </div>
            <div className="p-2.5 grid grid-cols-12 gap-3 items-center">
              <div className="col-span-12 lg:col-span-9">
                <EChartBox option={navOption} height={195} />
              </div>
              <div className="col-span-12 lg:col-span-3 bg-[#0b1220] border border-[#1a273e] rounded-md p-2.5 text-xs tabular-nums space-y-1.5">
                <div className="flex justify-between"><span className="text-slate-400">区间收益</span><span className="text-emerald-400 font-semibold">+{data.nav_chart.metrics.period_return}%</span></div>
                <div className="flex justify-between"><span className="text-slate-400">基准收益</span><span className="text-slate-200">+{data.nav_chart.metrics.benchmark_return}%</span></div>
                <div className="flex justify-between"><span className="text-slate-400">超额收益</span><span className="text-emerald-400 font-semibold">+{data.nav_chart.metrics.excess_return}%</span></div>
                <div className="flex justify-between"><span className="text-slate-400">年化收益</span><span className="text-white">{data.nav_chart.metrics.annual_return}%</span></div>
                <div className="flex justify-between"><span className="text-slate-400">最大回撤</span><span className="text-rose-400">{data.nav_chart.metrics.max_drawdown}%</span></div>
                <div className="flex justify-between"><span className="text-slate-400">波动率(年化)</span><span className="text-slate-200">{data.nav_chart.metrics.annual_vol}%</span></div>
                <div className="flex justify-between"><span className="text-slate-400">夏普比率</span><span className="text-blue-300 font-semibold">{data.nav_chart.metrics.sharpe}</span></div>
              </div>
            </div>
          </div>

          {/* Bottom Tabbed Blotter: Positions / Orders / Trade Plans */}
          <div className="eq-card overflow-hidden">
            <div className="eq-card-header">
              <div className="flex items-center gap-4 text-xs">
                {[
                  { id: 'positions', label: `持仓头寸 (${data.positions.length})` },
                  { id: 'orders', label: `委托与成交 (${data.orders.length})` },
                  { id: 'plans', label: `待审批交易计划 (${data.trade_plans.length})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTableTab(t.id as any)}
                    className={`pb-1 -mb-2.5 border-b-2 cursor-pointer ${
                      tableTab === t.id ? 'border-blue-500 text-white font-semibold' : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {tableTab === 'positions' && (
                <select
                  value={marketFilter}
                  onChange={(e) => setMarketFilter(e.target.value)}
                  className="bg-[#0b1220] border border-[#223454] rounded text-[11px] text-slate-300 px-2 py-0.5"
                >
                  <option value="全部市场">全部市场</option>
                  <option value="A股">A股</option>
                  <option value="美股">美股</option>
                </select>
              )}
            </div>

            <div className="overflow-x-auto">
              {tableTab === 'positions' && (
                <table className="w-full text-[11.5px] tabular-nums">
                  <thead>
                    <tr className="text-slate-400 border-b border-[#19263d]">
                      <th className="text-left py-2 px-3">代码</th>
                      <th className="text-left py-2 px-2">名称</th>
                      <th className="text-left py-2 px-2">市场/策略</th>
                      <th className="text-right py-2 px-2">持仓</th>
                      <th className="text-right py-2 px-2">成本价</th>
                      <th className="text-right py-2 px-2">最新价</th>
                      <th className="text-right py-2 px-2">市值(CNY)</th>
                      <th className="text-right py-2 px-2">累计盈亏%</th>
                      <th className="text-right py-2 px-3">权重</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPositions.map((p: any) => (
                      <tr key={p.symbol} onClick={() => onOpenStock(p.symbol)} className="border-b border-[#141f33] last:border-0 hover:bg-[#16233a] cursor-pointer">
                        <td className="py-2 px-3 font-mono text-blue-300">{p.symbol}</td>
                        <td className="py-2 px-2 text-white font-medium">{p.name}</td>
                        <td className="py-2 px-2 text-slate-400">{p.market} · {p.strategy_name}</td>
                        <td className="py-2 px-2 text-right text-slate-200">{p.quantity}</td>
                        <td className="py-2 px-2 text-right text-slate-400">{p.avg_cost.toFixed(2)}</td>
                        <td className="py-2 px-2 text-right text-white">{p.last_price.toFixed(2)}</td>
                        <td className="py-2 px-2 text-right text-slate-100">{p.market_value_cny.toLocaleString()}</td>
                        <td className={`py-2 px-2 text-right font-semibold ${p.return_pct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {p.return_pct >= 0 ? '+' : ''}{p.return_pct.toFixed(2)}%
                        </td>
                        <td className="py-2 px-3 text-right text-slate-300">{p.weight_pct.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tableTab === 'orders' && (
                <table className="w-full text-[11.5px] tabular-nums">
                  <thead>
                    <tr className="text-slate-400 border-b border-[#19263d]">
                      <th className="text-left py-2 px-3">订单号</th>
                      <th className="text-left py-2 px-2">标的</th>
                      <th className="text-left py-2 px-2">方向/类型</th>
                      <th className="text-right py-2 px-2">数量</th>
                      <th className="text-right py-2 px-2">成交价</th>
                      <th className="text-right py-2 px-2">手续费</th>
                      <th className="text-left py-2 px-2">状态</th>
                      <th className="text-right py-2 px-3">时间</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.orders.map((o: any) => (
                      <tr key={o.id} className="border-b border-[#141f33] last:border-0">
                        <td className="py-2 px-3 font-mono text-slate-400">{o.id}</td>
                        <td className="py-2 px-2 text-white">{o.name} <span className="text-blue-300 font-mono">{o.symbol}</span></td>
                        <td className="py-2 px-2">
                          <span className={o.side === 'BUY' ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                            {o.side === 'BUY' ? '买入' : '卖出'}
                          </span> · {o.order_type}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-200">{o.quantity}</td>
                        <td className="py-2 px-2 text-right text-white">{o.price.toFixed(2)} {o.currency}</td>
                        <td className="py-2 px-2 text-right text-slate-400">{o.fee.toFixed(2)}</td>
                        <td className="py-2 px-2">
                          <span className={`px-1.5 py-0.5 rounded text-[10.5px] ${o.status === 'FILLED' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                            {o.status === 'FILLED' ? '已成交' : '挂单中'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right text-slate-500">{o.created_at}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tableTab === 'plans' && (
                <div className="p-3 space-y-2">
                  {data.trade_plans.map((p: any) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 bg-[#0b1220] border border-[#1d2c46] rounded-md px-3.5 py-2.5 text-xs">
                      <div>
                        <div className="font-semibold text-white flex items-center gap-2">
                          <span className={`px-1.5 py-0.5 rounded text-[10.5px] ${p.action === 'BUY' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
                            {p.action === 'BUY' ? '信号买入' : '信号卖出'}
                          </span>
                          {p.name} ({p.symbol}) × {p.qty} 股
                          <span className="text-slate-400 font-normal">· {p.strategy}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{p.reason}</div>
                      </div>
                      <button
                        onClick={() => handleExecutePlan(p)}
                        className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium cursor-pointer"
                      >
                        审批并执行模拟单
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Execution Log & Today Stats (Matching Slide 6 Footer) */}
          <div className="eq-card p-3 flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
            <div className="space-y-1 flex-1 min-w-[280px]">
              <div className="text-slate-400 flex items-center gap-1.5 font-medium">
                <Terminal className="w-3.5 h-3.5 text-blue-400" /> 系统日志 (最新执行)
              </div>
              {data.events.slice(0, 2).map((ev: any) => (
                <div key={ev.id} className="text-[11.5px] text-slate-300 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span className="text-slate-500 font-mono">{ev.event_time}</span>
                  <span className="text-blue-300">[{ev.event_type}]</span>
                  <span className="truncate">{ev.symbol} {ev.message}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-6 border-l border-[#1c2a42] pl-5">
              <div><div className="text-[10.5px] text-slate-400">今日委托</div><div className="text-base font-bold text-white">{data.today_stats.orders_count}</div></div>
              <div><div className="text-[10.5px] text-slate-400">成交笔数</div><div className="text-base font-bold text-white">{data.today_stats.filled_count}</div></div>
              <div><div className="text-[10.5px] text-slate-400">成交金额</div><div className="text-base font-bold text-white">{data.today_stats.turnover_cny.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</div></div>
              <div><div className="text-[10.5px] text-slate-400">成交胜率</div><div className="text-base font-bold text-emerald-400">{data.today_stats.fill_rate_pct}%</div></div>
            </div>
          </div>
        </div>

        {/* Right 3 Columns: Live Execution Feed + Risk Limits + System Health Gauge (Matching Slide 6) */}
        <div className="col-span-12 xl:col-span-3 flex flex-col gap-3">
          {/* Live Execution Feed */}
          <div className="eq-card overflow-hidden">
            <div className="eq-card-header">
              <span className="text-xs font-semibold text-white">执行动态 (实时)</span>
              <span className="text-[10.5px] text-emerald-400">● LIVE</span>
            </div>
            <div className="p-2.5 space-y-2 max-h-64 overflow-y-auto text-[11px]">
              {data.events.slice(0, 8).map((ev: any) => (
                <div key={ev.id} className="flex items-start gap-2 border-b border-[#152034] pb-1.5 last:border-0">
                  <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${ev.level === 'danger' ? 'bg-rose-400' : ev.level === 'success' ? 'bg-emerald-400' : 'bg-blue-400'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-slate-500">{ev.event_time}</span>
                      <span className="text-slate-300 font-medium">{ev.event_type}</span>
                      {ev.side && <span className={ev.side === '买入' ? 'text-emerald-400' : 'text-rose-400'}>{ev.side}</span>}
                      {ev.symbol && <span className="font-mono text-blue-300">{ev.symbol}</span>}
                    </div>
                    <div className="text-slate-400 truncate mt-0.5">{ev.message}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Risk Limits Monitoring */}
          <div className="eq-card overflow-hidden">
            <div className="eq-card-header">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-blue-400" /> 风险限额监控
              </span>
            </div>
            <div className="p-3 space-y-2.5 text-[11.5px] tabular-nums">
              {data.risk_limits.map((r: any) => {
                const ratio = Math.min(100, (r.current / r.limit) * 100);
                return (
                  <div key={r.name} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-300">{r.name}</span>
                      <span className="text-slate-200">{r.current}{r.unit} / <span className="text-slate-500">{r.limit}{r.unit}</span></span>
                    </div>
                    <div className="h-1.5 bg-[#172338] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${ratio > 80 ? 'bg-rose-500' : ratio > 65 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                        style={{ width: `${ratio}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* System Health Telemetry + 100% Circular Gauge */}
          <div className="eq-card overflow-hidden flex-1">
            <div className="eq-card-header">
              <span className="text-xs font-semibold text-white">系统健康状态</span>
            </div>
            <div className="p-3 grid grid-cols-12 items-center gap-2">
              <div className="col-span-7 space-y-1.5 text-[11px]">
                {data.system_health.services.map((sv: any) => (
                  <div key={sv.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-300">
                      <span className={`w-1.5 h-1.5 rounded-full ${sv.status === '正常' ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                      {sv.name}
                    </span>
                    <span className="text-slate-400 tabular-nums">{sv.detail}</span>
                  </div>
                ))}
              </div>
              <div className="col-span-5 flex flex-col items-center justify-center">
                <div
                  className="w-24 h-24 rounded-full flex items-center justify-center"
                  style={{
                    background: `conic-gradient(#10b981 ${healthScore * 3.6}deg, #1b2840 0deg)`,
                  }}
                >
                  <div className="w-[78px] h-[78px] rounded-full bg-[#0e1626] flex flex-col items-center justify-center tabular-nums">
                    <span className="text-[10px] text-slate-400">系统健康度</span>
                    <span className="text-lg font-bold text-white">{healthScore}%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
