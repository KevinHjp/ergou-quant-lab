import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Database,
  Download,
  FileText,
  Globe,
  Layers,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api/client';
import type { NavTab } from '../components/LayoutShell';

interface DataFoundationViewProps {
  onNavigate: (tab: NavTab) => void;
}

const ROUTE_TO_TAB: Record<string, NavTab> = {
  '/market': 'market',
  '/research': 'research',
  '/smart': 'smart',
  '/risk': 'risk',
  '/trading': 'trading',
  '/data': 'data',
};

export const DataFoundationView: React.FC<DataFoundationViewProps> = ({ onNavigate }) => {
  const [data, setData] = useState<any>(null);
  const [report, setReport] = useState<any>(null);
  const [showReport, setShowReport] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const load = () => {
    api.dataFoundation().then(setData).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleSyncRealData = async () => {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await api.syncRealData(true);
      setSyncMsg(`同步完成：${res.synced_symbols}/${res.total_symbols} 只标的，共加载 ${res.total_bars_loaded.toLocaleString()} 条真实前复权日线（耗时 ${res.elapsed_sec}s）`);
      load();
    } catch (e: any) {
      setSyncMsg(`同步失败：${e.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const handleGenerateReport = async () => {
    const rep = await api.dailyReport();
    setReport(rep);
    setShowReport(true);
  };

  const handleDownloadReport = () => {
    if (!report) return;
    const blob = new Blob([report.markdown], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.title}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!data) {
    return <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">正在加载 V1 产品全景与金融数据底座...</div>;
  }

  const p = data.panorama;
  const stats = p.platform_stats;
  const totalFeatures = p.eight_modules.reduce((acc: number, m: any) => acc + m.features.length, 0);

  return (
    <div className="flex-1 min-w-0 overflow-y-auto p-3.5 space-y-4">
      {/* Header Panorama Banner (Matching Slide 7) */}
      <div className="eq-card p-5 bg-gradient-to-r from-[#0e1e3a] via-[#12264a] to-[#0f1c35] border-blue-500/30">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 border border-blue-400/40 text-blue-300 text-xs font-semibold">
                V1 · 完整产品全景与功能审计蓝图
              </span>
              <span className="text-xs text-emerald-400 font-medium">
                六大核心竞争力 · 八大专业模块 · {totalFeatures} 项核心产品功能
              </span>
            </div>
            <h1 className="text-xl font-bold text-white mt-1.5">二狗量化实验室 V1.0 · 统一金融引擎与双市场共享底座</h1>
            <p className="text-xs text-slate-300 mt-1">{p.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleSyncRealData}
              disabled={syncing}
              className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-xs text-white font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? '正在同步真实日线...' : '一键同步中美港真实行情'}
            </button>
            <button
              onClick={handleGenerateReport}
              className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-500 text-xs text-white font-semibold flex items-center gap-1.5 cursor-pointer shadow-lg shadow-blue-600/25"
            >
              <FileText className="w-4 h-4" /> 生成今日投资日报 (Markdown)
            </button>
          </div>
        </div>
        {syncMsg && (
          <div className="mt-3 px-3 py-2 rounded bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-300">
            {syncMsg}
          </div>
        )}

        {/* Platform Data Scale KPIs (Matching Slide 7 Bottom Strip) */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-4 tabular-nums">
          {[
            { label: '中美两市证券目录', val: stats.total_catalog.toLocaleString() },
            { label: '21日价格合格证券', val: stats.qualified_21d.toLocaleString() },
            { label: 'A股有效历史日线', val: `${stats.cn_daily_bars_wan} 万` },
            { label: 'EODHD 历史行情', val: `${stats.us_eodhd_bars_wan} 万` },
            { label: '登记 Alpha 因子', val: `${stats.registered_factors}` },
            { label: '登记策略 / 组合', val: `${stats.registered_strategies}` },
          ].map((s) => (
            <div key={s.label} className="bg-[#091224]/80 border border-[#22375c] rounded-lg p-3 text-center">
              <div className="text-lg font-bold text-blue-300">{s.val}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Real Multi-Source Data Provider Matrix (Tencent / Eastmoney / 同花顺 iFinD / QMT / Tushare / EODHD) */}
      {data.real_data_status && (
        <div className="eq-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-400" /> 真实行情多数据源与 Failover 路由管理（参考 daily_stock_analysis 架构）
            </div>
            <div className="text-[11px] text-slate-300 tabular-nums">
              本地 SQLite 真实日线库：<strong className="text-emerald-400">{data.real_data_status.cached_symbols}</strong> 只标的 ·{' '}
              <strong className="text-blue-300">{data.real_data_status.cached_bars.toLocaleString()}</strong> 条真实日线 ·{' '}
              区间 {data.real_data_status.date_from} ~ {data.real_data_status.date_to}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 text-xs">
            {(data.real_data_status.providers || []).map((prov: any) => {
              const active = prov.status.includes('已激活') || prov.status.includes('已就绪') || prov.status.includes('已配置') || prov.status.includes('已检测');
              return (
                <div key={prov.id} className="bg-[#0b1220] border border-[#1d2c46] rounded-lg p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white truncate">{prov.name}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${active ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-slate-700/40 text-slate-400'}`}>
                      {prov.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-blue-300">{prov.markets}</div>
                  <div className="text-[10.5px] text-slate-400 leading-relaxed">{prov.note}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* J1 - J7 Continuous Investment Closed Loop */}
      <div className="eq-card p-4 space-y-3">
        <div className="text-xs font-semibold text-white flex items-center gap-2">
          <Layers className="w-4 h-4 text-blue-400" /> J1 – J7 持续投资闭环 (完整业务流程)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {p.j_loop.map((step: any, idx: number) => (
            <div key={step.code} className="relative bg-[#0b1220] border border-[#1d2e4c] rounded-lg p-2.5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-400">{step.code}</span>
                {idx < p.j_loop.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-slate-600 hidden lg:block" />}
              </div>
              <div className="text-xs font-semibold text-white mt-1">{step.title}</div>
              <div className="text-[10.5px] text-slate-400 mt-0.5">{step.detail}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 8 Professional Modules x 75 Core Product Features Matrix (Matching Slide 7) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-blue-400" /> 共享完整专业投资能力（八大模块 · {totalFeatures} 项核心功能全覆盖）
          </h2>
          <span className="text-[11px] text-slate-400">点击任意模块卡片可直达对应工作台</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {p.eight_modules.map((mod: any) => (
            <div
              key={mod.id}
              onClick={() => onNavigate(ROUTE_TO_TAB[mod.route] || 'workbench')}
              className="eq-card p-3.5 hover:border-blue-500/60 transition cursor-pointer flex flex-col justify-between gap-2.5"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded bg-blue-600/20 border border-blue-500/40 text-blue-300 text-xs font-bold flex items-center justify-center">
                      {mod.id}
                    </span>
                    <span className="text-xs font-bold text-white">{mod.name}</span>
                  </div>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    {mod.maturity}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">{mod.desc}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {mod.features.map((feat: string) => (
                  <span key={feat} className="text-[10.5px] px-2 py-0.5 rounded bg-[#0c1426] border border-[#1d2c46] text-slate-300">
                    {feat}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Six Core Competitiveness Pillars + V1 Audit Acceptance Framework */}
      <div className="grid grid-cols-12 gap-3.5">
        <div className="col-span-12 lg:col-span-7 eq-card p-4 space-y-3">
          <div className="text-xs font-semibold text-white flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-400" /> 六大核心竞争力（长期战略基线）
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {p.six_pillars.map((pil: any) => (
              <div key={pil.id} className="bg-[#0b1220] border border-[#1d2c46] rounded-lg p-3">
                <div className="text-xs font-semibold text-blue-300">{pil.id}. {pil.name}</div>
                <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">{pil.desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="col-span-12 lg:col-span-5 eq-card p-4 space-y-2.5">
          <div className="text-xs font-semibold text-white flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" /> V1 审计验收框架
          </div>
          {p.audit_framework.map((af: any) => (
            <div key={af.item} className="flex items-start justify-between gap-2 bg-[#0b1220] border border-[#1d2c46] rounded px-3 py-2 text-xs">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-white font-medium">{af.item}</div>
                  <div className="text-[10.5px] text-slate-400">{af.desc}</div>
                </div>
              </div>
              <span className="text-[10.5px] text-emerald-300 shrink-0">{af.status}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Dual-Market Ledger, FX Rates, Calendars & Scheduled Jobs (Modules 07 & 08) */}
      <div className="grid grid-cols-12 gap-3.5 text-xs tabular-nums">
        <div className="col-span-12 lg:col-span-4 eq-card p-4 space-y-2.5">
          <div className="font-semibold text-white flex items-center gap-1.5">
            <Database className="w-4 h-4 text-blue-400" /> 双币统一账本与汇率管理
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
              <div className="text-slate-400 text-[10.5px]">人民币现金</div>
              <div className="text-sm font-bold text-white mt-0.5">¥{data.dual_ledger.cny_cash.toLocaleString()}</div>
            </div>
            <div className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5">
              <div className="text-slate-400 text-[10.5px]">美元现金</div>
              <div className="text-sm font-bold text-white mt-0.5">${data.dual_ledger.usd_cash.toLocaleString()}</div>
            </div>
          </div>
          <div className="space-y-1.5 pt-1">
            {data.fx_rates.map((fx: any) => (
              <div key={fx.pair} className="flex justify-between border-b border-[#152034] pb-1 last:border-0">
                <span className="text-slate-300 font-mono">{fx.pair}</span>
                <span className="text-white font-semibold">{fx.rate.toFixed(4)}</span>
                <span className="text-slate-500 text-[10.5px]">{fx.source}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="col-span-12 lg:col-span-4 eq-card p-4 space-y-2.5">
          <div className="font-semibold text-white">中美港多市场交易日历与交收规则</div>
          <div className="space-y-2">
            {data.trading_calendars.map((c: any) => (
              <div key={c.market} className="bg-[#0b1220] border border-[#1a273e] rounded p-2.5 space-y-0.5">
                <div className="text-blue-300 font-semibold">{c.market}</div>
                <div className="text-slate-300 text-[11px]">时段: {c.session}</div>
                <div className="text-slate-400 text-[10.5px]">交收: {c.settlement} · 下次休市: {c.next_holiday}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="col-span-12 lg:col-span-4 eq-card p-4 space-y-2.5">
          <div className="font-semibold text-white flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-cyan-400" /> 后台预约调度与数据巡检任务
          </div>
          <div className="space-y-1.5">
            {data.scheduled_jobs.map((j: any) => (
              <div key={j.id} className="flex items-center justify-between bg-[#0b1220] border border-[#1a273e] rounded px-2.5 py-2">
                <div>
                  <div className="text-slate-200 font-medium">{j.name}</div>
                  <div className="text-[10.5px] text-slate-500">{j.cron} · 上次: {j.last_run}</div>
                </div>
                <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">{j.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Daily Investment Report Modal */}
      {showReport && report && (
        <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4" onClick={() => setShowReport(false)}>
          <div className="w-full max-w-2xl eq-card p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#1d2c46] pb-3">
              <span className="text-sm font-bold text-white">{report.title}</span>
              <div className="flex gap-2">
                <button onClick={handleDownloadReport} className="px-3 py-1 rounded bg-blue-600 text-xs text-white flex items-center gap-1 cursor-pointer">
                  <Download className="w-3.5 h-3.5" /> 下载 Markdown
                </button>
                <button onClick={() => setShowReport(false)} className="px-2.5 py-1 rounded bg-[#18243b] text-xs text-slate-300 cursor-pointer">
                  关闭
                </button>
              </div>
            </div>
            <pre className="bg-[#09101d] border border-[#1c2b46] rounded p-3.5 text-xs text-slate-200 whitespace-pre-wrap font-mono max-h-96 overflow-y-auto leading-relaxed">
              {report.markdown}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
