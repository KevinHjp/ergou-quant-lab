import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  HeartPulse,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { api } from '../api/client';

interface SmartInvestmentViewProps {
  onOpenStock: (symbol: string) => void;
}

export const SmartInvestmentView: React.FC<SmartInvestmentViewProps> = ({ onOpenStock }) => {
  const [capital, setCapital] = useState(200000);
  const [riskLevel, setRiskLevel] = useState<'稳健' | '平衡' | '进取'>('平衡');
  const [horizon, setHorizon] = useState(12);
  const [marketPref, setMarketPref] = useState<'中美均衡' | '仅A股' | '仅美股'>('中美均衡');
  const [plan, setPlan] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [execMsg, setExecMsg] = useState<string | null>(null);

  // AI Investment Assistant
  const [messages, setMessages] = useState<{ role: 'ai' | 'user'; text: string; chips?: string[] }[]>([
    {
      role: 'ai',
      text: '您好！我是二狗量化实验室 AI 投资助手（智能投资模式）。输入您的本金与风险偏好即可生成透明的双市场配置方案（含每只标的的选择理由与风险反证），或直接向我提问组合体检与调仓建议。',
      chips: ['当前组合风险有多大？', '给我一份调仓建议', '解读 VQM 多因子策略表现'],
    },
  ]);
  const [chatInput, setChatInput] = useState('');

  const generatePlan = async () => {
    const res = await api.smartPlan({
      capital_cny: capital,
      risk_level: riskLevel,
      horizon_months: horizon,
      market_pref: marketPref,
    });
    setPlan(res);
  };

  useEffect(() => {
    generatePlan();
    api.smartHealth().then(setHealth).catch(() => {});
  }, []);

  const handleAsk = async (q: string) => {
    if (!q.trim()) return;
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setChatInput('');
    const res = await api.smartAssistant(q);
    setMessages((prev) => [...prev, { role: 'ai', text: res.answer, chips: res.suggested_followups }]);
  };

  const handleOneClickPaperBuy = async (rec: any) => {
    try {
      const qty = Math.max(1, Math.floor((rec.amount_cny / (rec.currency === 'USD' ? 7.185 : 1)) / rec.price / 4));
      const res = await api.placeOrder({
        symbol: rec.symbol,
        side: 'BUY',
        quantity: qty,
        order_type: 'MARKET',
        strategy_name: '智能投资一键跟投',
      });
      setExecMsg(res.message);
      api.smartHealth().then(setHealth).catch(() => {});
    } catch (e: any) {
      setExecMsg(`执行提示: ${e.message}`);
    }
  };

  return (
    <div className="flex-1 min-w-0 overflow-y-auto p-3.5 space-y-3.5">
      {/* Top Hero Banner (Matching Slide 7 Smart Mode) */}
      <div className="eq-card p-4 bg-gradient-to-r from-[#10203d] via-[#101a2e] to-[#0f172a] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full bg-blue-500/20 border border-blue-500/40 text-blue-300 text-[11px] font-medium flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> 智能投资模式 · Module 04
            </span>
            <span className="text-xs text-slate-400">面向普通投资者 / 透明化决策闭环</span>
          </div>
          <h1 className="text-lg font-bold text-white">智能投资决策中心：从投资目标到透明方案、理由与反证</h1>
        </div>
        {health && (
          <div className="flex items-center gap-3 bg-[#0b1220] border border-[#1f3152] rounded-lg px-4 py-2.5 tabular-nums">
            <HeartPulse className="w-6 h-6 text-emerald-400" />
            <div>
              <div className="text-[11px] text-slate-400">当前组合投资体检</div>
              <div className="text-base font-bold text-white">
                {health.overall_score} 分 <span className="text-xs text-emerald-400 font-medium ml-1">{health.grade}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {execMsg && (
        <div className="px-3.5 py-2 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-300 flex justify-between">
          <span>{execMsg}</span>
          <button onClick={() => setExecMsg(null)} className="cursor-pointer">×</button>
        </div>
      )}

      <div className="grid grid-cols-12 gap-3.5">
        {/* Left 8 Columns: Configurator + Generated Plan with Thesis & Counter-Thesis */}
        <div className="col-span-12 xl:col-span-8 space-y-3.5">
          {/* Goal Configurator */}
          <div className="eq-card p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">投入本金 (CNY)</label>
                <input
                  type="number"
                  step="10000"
                  value={capital}
                  onChange={(e) => setCapital(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded bg-[#0a111f] border border-[#243757] text-white tabular-nums font-semibold"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">风险偏好</label>
                <div className="grid grid-cols-3 gap-1 bg-[#0a111f] p-1 rounded border border-[#243757]">
                  {(['稳健', '平衡', '进取'] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => setRiskLevel(r)}
                      className={`py-1 rounded cursor-pointer ${riskLevel === r ? 'bg-blue-600 text-white font-medium' : 'text-slate-400'}`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-slate-400 block mb-1">持有期限 (月)</label>
                <select
                  value={horizon}
                  onChange={(e) => setHorizon(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded bg-[#0a111f] border border-[#243757] text-white"
                >
                  <option value={6}>6 个月 (中期)</option>
                  <option value={12}>12 个月 (1年期)</option>
                  <option value={36}>36 个月 (长期复利)</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400 block mb-1">市场偏好</label>
                <select
                  value={marketPref}
                  onChange={(e) => setMarketPref(e.target.value as any)}
                  className="w-full px-3 py-2 rounded bg-[#0a111f] border border-[#243757] text-white"
                >
                  <option value="中美均衡">中美双市场均衡</option>
                  <option value="仅A股">仅聚焦 A 股</option>
                  <option value="仅美股">仅聚焦美股</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={generatePlan}
                className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-500 text-xs text-white font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <TrendingUp className="w-3.5 h-3.5" /> 生成智能投资方案
              </button>
            </div>
          </div>

          {/* Plan Summary + Recommendations with Bull Thesis & Bear Counter-Thesis */}
          {plan && (
            <div className="eq-card p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1b2942] pb-3">
                <div>
                  <h2 className="text-sm font-bold text-white">{plan.plan_summary.plan_name}</h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">{plan.plan_summary.rebalance_schedule}</p>
                </div>
                <div className="flex gap-4 text-xs tabular-nums">
                  <div><span className="text-slate-400">预期年化</span> <strong className="text-emerald-400 ml-1">+{plan.plan_summary.expected_annual_return}%</strong></div>
                  <div><span className="text-slate-400">预期波动</span> <strong className="text-white ml-1">{plan.plan_summary.expected_annual_vol}%</strong></div>
                  <div><span className="text-slate-400">最大回撤</span> <strong className="text-rose-400 ml-1">{plan.plan_summary.expected_max_drawdown}%</strong></div>
                  <div><span className="text-slate-400">配置比例</span> <strong className="text-blue-300 ml-1">A股 {plan.plan_summary.cn_ratio_pct}% / 美股 {plan.plan_summary.us_ratio_pct}% / 现金 {plan.plan_summary.cash_ratio_pct}%</strong></div>
                </div>
              </div>

              <div className="space-y-2.5">
                {plan.recommendations.map((rec: any) => (
                  <div key={rec.symbol} className="bg-[#0b1220] border border-[#1d2c46] rounded-lg p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
                      <div className="flex items-center gap-2.5">
                        <button onClick={() => onOpenStock(rec.symbol)} className="text-sm font-bold text-blue-300 hover:underline cursor-pointer">
                          {rec.name} ({rec.symbol})
                        </button>
                        <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-[#182640] text-slate-300">{rec.market} · {rec.sector}</span>
                        <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">AI评分 {rec.score}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <span>建议权重 <strong className="text-white">{rec.weight_pct}%</strong></span>
                        <span>配置金额 <strong className="text-blue-300">¥{rec.amount_cny.toLocaleString()}</strong></span>
                        <button
                          onClick={() => handleOneClickPaperBuy(rec)}
                          className="px-2.5 py-1 rounded bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/40 text-[11px] transition cursor-pointer"
                        >
                          模拟建仓
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11.5px]">
                      <div className="bg-emerald-950/25 border border-emerald-500/20 rounded p-2.5">
                        <div className="text-emerald-400 font-semibold flex items-center gap-1 mb-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> 证券选择理由 (正证)
                        </div>
                        <p className="text-slate-300 leading-relaxed">{rec.thesis}</p>
                      </div>
                      <div className="bg-rose-950/25 border border-rose-500/20 rounded p-2.5">
                        <div className="text-rose-400 font-semibold flex items-center gap-1 mb-1">
                          <AlertCircle className="w-3.5 h-3.5" /> 核心风险提示 (反证)
                        </div>
                        <p className="text-slate-300 leading-relaxed">{rec.counter_thesis}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right 4 Columns: 5D Portfolio Health Check + Rebalance Advice + AI Assistant */}
        <div className="col-span-12 xl:col-span-4 flex flex-col gap-3.5">
          {health && (
            <div className="eq-card p-3.5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#1b2942] pb-2">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" /> 五维投资体检与调仓建议
                </span>
                <span className="text-xs text-emerald-400 font-bold tabular-nums">{health.overall_score} / 100</span>
              </div>
              <div className="space-y-2 text-[11.5px] tabular-nums">
                {health.dimensions.map((d: any) => (
                  <div key={d.name} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-200 font-medium">{d.name}</span>
                      <span className="text-blue-300">{d.score} 分</span>
                    </div>
                    <div className="h-1.5 bg-[#172338] rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 rounded-full" style={{ width: `${d.score}%` }} />
                    </div>
                    <div className="text-[10.5px] text-slate-400">{d.comment}</div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[#1b2942] space-y-2">
                <div className="text-xs font-semibold text-white">智能调仓建议</div>
                {health.rebalance_suggestions.map((s: any) => (
                  <div key={s.symbol} className="bg-[#0b1220] border border-[#1d2c46] rounded p-2.5 text-[11px] space-y-1">
                    <div className="flex justify-between">
                      <span className="font-semibold text-blue-300">{s.name} ({s.symbol})</span>
                      <span className="text-amber-300">{s.action}</span>
                    </div>
                    <div className="text-slate-400">{s.reason}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Context-aware AI Investment Assistant */}
          <div className="eq-card flex flex-col overflow-hidden flex-1 min-h-[360px]">
            <div className="eq-card-header">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-blue-400" /> AI 投资助手 (实时读取双币账本)
              </span>
            </div>
            <div className="flex-1 p-3 space-y-2.5 overflow-y-auto max-h-80 text-xs">
              {messages.map((m, i) => (
                <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[92%] rounded-lg px-3 py-2 whitespace-pre-line leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-blue-600 text-white'
                        : 'bg-[#0b1220] border border-[#1d2c46] text-slate-200'
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.chips && (
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {m.chips.map((c) => (
                        <button
                          key={c}
                          onClick={() => handleAsk(c)}
                          className="text-[10.5px] px-2 py-0.5 rounded-full bg-[#132038] hover:bg-[#1c3157] text-blue-300 border border-blue-500/30 cursor-pointer"
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="p-2.5 border-t border-[#1b2942] flex gap-2">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAsk(chatInput)}
                placeholder="问我：风险体检、调仓建议或 VQM 因子表现..."
                className="flex-1 bg-[#0a111f] border border-[#243757] rounded-md px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
              />
              <button
                onClick={() => handleAsk(chatInput)}
                className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
