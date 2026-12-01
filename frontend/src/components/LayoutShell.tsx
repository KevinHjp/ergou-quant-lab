import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Briefcase,
  CandlestickChart,
  Database,
  Flame,
  FlaskConical,
  HelpCircle,
  LayoutDashboard,
  Minus,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  Square,
  User,
  X,
} from 'lucide-react';
import { api } from '../api/client';

declare global {
  interface Window {
    ergouDesktop?: {
      isDesktop: boolean;
      platform: string;
      minimize: () => void;
      toggleMaximize: () => void;
      close: () => void;
    };
  }
}

export type NavTab =
  | 'workbench'
  | 'market'
  | 'stock'
  | 'research'
  | 'smart'
  | 'risk'
  | 'trading'
  | 'data';

interface LayoutShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenStock: (symbol: string) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'workbench', label: '工作台', icon: LayoutDashboard },
  { id: 'smart', label: '智能投资', icon: Sparkles },
  { id: 'market', label: '市场', icon: Flame },
  { id: 'stock', label: '个股研究', icon: CandlestickChart },
  { id: 'research', label: '专业研究', icon: FlaskConical },
  { id: 'risk', label: '风险分析', icon: ShieldAlert },
  { id: 'trading', label: '交易执行', icon: Activity },
  { id: 'data', label: '数据中心', icon: Database },
];

export const LayoutShell: React.FC<LayoutShellProps> = ({
  activeTab,
  onSelectTab,
  onOpenStock,
  children,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searchResult, setSearchResult] = useState<{ securities: any[]; factors: any[] }>({
    securities: [],
    factors: [],
  });
  const [cpuPct, setCpuPct] = useState(12);
  const [memGb, setMemGb] = useState(1.37);
  const [cacheStats, setCacheStats] = useState<any>(null);
  const [syncing, setSyncing] = useState(false);
  const desktop = typeof window !== 'undefined' ? window.ergouDesktop : undefined;

  useEffect(() => {
    api.dataProviders().then(setCacheStats).catch(() => {});
  }, []);

  const handleQuickSync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await api.syncRealData(true);
      const st = await api.dataProviders();
      setCacheStats(st);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    const t = setTimeout(() => {
      api.search(query).then(setSearchResult).catch(() => {});
    }, 120);
    return () => clearTimeout(t);
  }, [query, searchOpen]);

  useEffect(() => {
    const iv = setInterval(() => {
      setCpuPct(10 + Math.floor(Math.random() * 8));
      setMemGb(Number((1.34 + Math.random() * 0.08).toFixed(2)));
    }, 5000);
    return () => clearInterval(iv);
  }, []);

  const isSmartMode = activeTab === 'smart';

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#080d17] text-slate-100">
      {/* Top Institutional Navigation Bar (Frameless Electron Draggable Titlebar) */}
      <header className="h-12 shrink-0 bg-[#0b1220] border-b border-[#1c2940] px-3 flex items-center justify-between gap-2 select-none z-30 electron-drag">
        {/* Left Brand */}
        <div className="flex items-center gap-3 min-w-0 electron-no-drag">
          <button
            onClick={() => onSelectTab('workbench')}
            className="flex items-center gap-2 text-left hover:opacity-95 transition shrink-0"
          >
            <div className="w-7 h-7 rounded-md bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <BarChart3 className="w-4 h-4 text-white" />
            </div>
            <div className="leading-tight">
              <div className="text-[13px] font-bold tracking-wider text-white flex items-center gap-1.5">
                ERGOU QUANT
                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  V1
                </span>
              </div>
              <div className="text-[10px] text-slate-400">二狗量化实验室</div>
            </div>
          </button>

          <div className="h-5 w-px bg-[#1f2e48] hidden xl:block" />

          {/* Primary Module Nav Tabs */}
          <nav className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`relative px-2.5 py-1.5 rounded-md text-[12.5px] font-medium flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#193055] text-white shadow-inner'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-[#131e33]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-blue-400' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-blue-400 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Controls: Dual Mode Switch + Global Search + Icons + Desktop Window Controls */}
        <div className="flex items-center gap-2 shrink-0 electron-no-drag">
          {/* Dual Mode Pill Switch (Slide 7 highlight) */}
          <div className="hidden lg:flex items-center bg-[#0f182a] border border-[#1e2d47] rounded-md p-0.5 text-[11px]">
            <button
              onClick={() => onSelectTab('smart')}
              className={`px-2 py-1 rounded flex items-center gap-1 transition cursor-pointer ${
                isSmartMode ? 'bg-blue-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Bot className="w-3 h-3" />
              智能模式
            </button>
            <button
              onClick={() => onSelectTab(isSmartMode ? 'workbench' : activeTab)}
              className={`px-2 py-1 rounded flex items-center gap-1 transition cursor-pointer ${
                !isSmartMode ? 'bg-blue-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Briefcase className="w-3 h-3" />
              专业模式
            </button>
          </div>

          <button
            onClick={() => setSearchOpen(true)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#0f182a] border border-[#1f2e48] hover:border-blue-500/50 text-slate-400 text-xs w-44 xl:w-52 transition cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-slate-400" />
            <span className="truncate flex-1 text-left">代码 / 名称 / 因子 / 策略</span>
            <kbd className="text-[10px] px-1 py-0.5 rounded bg-[#18243b] text-slate-400 border border-[#253654]">
              ⌘K
            </kbd>
          </button>

          <button
            onClick={() => onSelectTab('trading')}
            title="实时执行与告警"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#162238] relative cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 absolute top-1.5 right-1.5" />
          </button>
          <button
            onClick={() => onSelectTab('data')}
            title="V1 产品全景与 75 项功能蓝图"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#162238] cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          <button
            onClick={() => onSelectTab('data')}
            title="系统配置与双币底座"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#162238] cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
          <div className="w-7 h-7 rounded-full bg-[#1c2e4f] border border-blue-500/40 flex items-center justify-center text-[11px] font-semibold text-blue-200">
            <User className="w-3.5 h-3.5" />
          </div>

          {desktop?.isDesktop && (
            <div className="flex items-center ml-1 pl-2 border-l border-[#1f2e48] gap-0.5">
              <button
                onClick={() => desktop.minimize()}
                title="最小化"
                className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#1a2740] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => desktop.toggleMaximize()}
                title="最大化 / 还原"
                className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#1a2740] cursor-pointer"
              >
                <Square className="w-3 h-3" />
              </button>
              <button
                onClick={() => desktop.close()}
                title="关闭窗口"
                className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-rose-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 min-h-0 overflow-hidden flex">{children}</main>

      {/* Bottom Institutional Status Bar (Matching Slide 1 & Slide 6) */}
      <footer className="h-7 shrink-0 bg-[#0a101d] border-t border-[#1a263c] px-3 flex items-center justify-between text-[11px] text-slate-400 select-none">
        <div className="flex items-center gap-4 overflow-x-auto whitespace-nowrap">
          <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            {desktop?.isDesktop ? '桌面客户端运行中' : '系统正常运行'}
          </span>
          <span className="text-slate-600">|</span>
          <button
            onClick={handleQuickSync}
            disabled={syncing}
            className="flex items-center gap-1 text-blue-300 hover:text-white transition cursor-pointer disabled:opacity-50"
            title="从腾讯财经/东方财富实时同步最新行情与前复权日线至本地 SQLite"
          >
            <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? '正在同步真实行情...' : `真实行情: ${cacheStats?.cached_symbols || 0} 标的 · ${(cacheStats?.cached_bars || 0).toLocaleString()} 条日线`}</span>
          </button>
          <span className="text-slate-600">|</span>
          <span>
            交易: <strong className="text-blue-300 font-medium">本地模拟账本</strong>
          </span>
          <span className="text-slate-600">|</span>
          <span className="tabular-nums">区间: {cacheStats?.date_from || '-'} ~ {cacheStats?.date_to || '-'}</span>
        </div>

        <div className="hidden md:flex items-center gap-4 tabular-nums">
          <div className="flex items-center gap-2">
            <span>CPU {cpuPct}%</span>
            <div className="w-14 h-1.5 bg-[#182338] rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 rounded-full" style={{ width: `${cpuPct * 3}%` }} />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span>MEM {memGb} GiB</span>
            <div className="w-14 h-1.5 bg-[#182338] rounded-full overflow-hidden">
              <div className="h-full bg-cyan-400 rounded-full" style={{ width: '42%' }} />
            </div>
          </div>
        </div>
      </footer>

      {/* Global Command Search Modal (⌘K) */}
      {searchOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-start justify-center pt-20"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-[#0f172a] border border-[#243757] rounded-xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-4 py-3 border-b border-[#1f2e48]">
              <Search className="w-4 h-4 text-blue-400" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="输入证券代码、名称（如 AAPL / 600519 / 茅台 / NVDA）或因子..."
                className="flex-1 bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
              />
              <button
                onClick={() => setSearchOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto p-3 space-y-3">
              <div>
                <div className="text-[11px] text-slate-400 px-2 mb-1.5">中美港全市场证券</div>
                <div className="space-y-1">
                  {searchResult.securities.map((s) => (
                    <button
                      key={s.symbol}
                      onClick={() => {
                        onOpenStock(s.symbol);
                        setSearchOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#192742] text-left transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-mono font-semibold text-blue-300 w-20">
                          {s.symbol}
                        </span>
                        <span className="text-sm text-white">{s.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1b2944] text-slate-300">
                          {s.market} · {s.sector}
                        </span>
                      </div>
                      <div className="text-right tabular-nums text-xs">
                        <span className="text-slate-200 mr-2">{s.price.toFixed(2)}</span>
                        <span className={s.change_pct >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                          {s.change_pct >= 0 ? '+' : ''}
                          {s.change_pct.toFixed(2)}%
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
              {searchResult.factors.length > 0 && (
                <div>
                  <div className="text-[11px] text-slate-400 px-2 mb-1.5">登记 Alpha 因子</div>
                  <div className="space-y-1">
                    {searchResult.factors.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => {
                          onSelectTab('research');
                          setSearchOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#192742] text-left transition cursor-pointer"
                      >
                        <div>
                          <div className="text-xs font-medium text-white">{f.name}</div>
                          <div className="text-[11px] text-slate-400">{f.desc}</div>
                        </div>
                        <span className="text-xs tabular-nums text-blue-300">
                          IC {f.ic_mean > 0 ? '+' : ''}
                          {f.ic_mean}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
