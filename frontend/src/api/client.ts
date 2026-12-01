/* Typed API client for ERGOU QUANT V1.0 */

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const err = await res.json();
      msg = err.detail || msg;
    } catch {
      // ignore json parse error
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  health: () => request<any>('/api/health'),
  search: (q: string) => request<any>(`/api/search?q=${encodeURIComponent(q)}`),

  // Slide 1: Workbench
  workbench: (period = '近1年') => request<any>(`/api/workbench?period=${encodeURIComponent(period)}`),
  createWorkspace: (payload: { name: string; category: string; description: string }) =>
    request<any>('/api/workspaces', { method: 'POST', body: JSON.stringify(payload) }),

  // Slide 5 & Slide 2: Market & Stock Research
  heatmap: (market = '美股', period = '1日') =>
    request<any>(`/api/market/heatmap?market=${encodeURIComponent(market)}&period=${encodeURIComponent(period)}`),
  intraday: (code = 'IXIC.US') => request<any>(`/api/market/intraday?code=${encodeURIComponent(code)}`),
  screener: (params: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') sp.set(k, String(v));
    });
    return request<any>(`/api/market/screener?${sp.toString()}`);
  },
  stockDetail: (symbol: string, timeframe = '1D') =>
    request<any>(`/api/stock/${encodeURIComponent(symbol)}?timeframe=${encodeURIComponent(timeframe)}`),

  // Slide 3: Alpha Lab & Backtest
  alphaFactors: (market = '中美双市场', category = '全部') =>
    request<any>(`/api/alpha/factors?market=${encodeURIComponent(market)}&category=${encodeURIComponent(category)}`),
  alphaFactorDetail: (factorId: string, market = '中美双市场') =>
    request<any>(`/api/alpha/factors/${encodeURIComponent(factorId)}?market=${encodeURIComponent(market)}`),
  alphaCustom: (payload: { name: string; expression: string; market: string }) =>
    request<any>('/api/alpha/custom', { method: 'POST', body: JSON.stringify(payload) }),
  runBacktest: (payload: any) =>
    request<any>('/api/backtest/run', { method: 'POST', body: JSON.stringify(payload) }),
  runNLStrategy: (prompt: string) =>
    request<any>('/api/backtest/nl', { method: 'POST', body: JSON.stringify({ prompt }) }),
  listNotes: () => request<any>('/api/research/notes'),
  createNote: (payload: { title: string; symbol: string; tags: string; content: string }) =>
    request<any>('/api/research/notes', { method: 'POST', body: JSON.stringify(payload) }),

  // Module 04: Smart Investment Mode
  smartPlan: (payload: any) =>
    request<any>('/api/smart/plan', { method: 'POST', body: JSON.stringify(payload) }),
  smartHealth: () => request<any>('/api/smart/health'),
  smartAssistant: (question: string) =>
    request<any>('/api/smart/assistant', { method: 'POST', body: JSON.stringify({ question }) }),

  // Slide 4: Portfolio Risk & Optimization
  riskDashboard: (portfolio = '公开模拟组合', benchmark = '沪深300', period = '最近3个月') =>
    request<any>(`/api/risk/dashboard?portfolio=${encodeURIComponent(portfolio)}&benchmark=${encodeURIComponent(benchmark)}&period=${encodeURIComponent(period)}`),
  optimizePortfolio: (method: string, max_single_weight = 0.25) =>
    request<any>('/api/risk/optimize', { method: 'POST', body: JSON.stringify({ method, max_single_weight }) }),

  // Slide 6: Automated Trading Command Center
  tradingCenter: () => request<any>('/api/trading/command-center'),
  placeOrder: (payload: { symbol: string; side: string; quantity: number; order_type: string; price?: number; strategy_name?: string }) =>
    request<any>('/api/trading/orders', { method: 'POST', body: JSON.stringify(payload) }),
  toggleStrategy: (id: string) =>
    request<any>(`/api/trading/strategies/${encodeURIComponent(id)}/toggle`, { method: 'POST' }),
  toggleMaster: (payload: { enabled?: boolean; emergency_stop?: boolean }) =>
    request<any>('/api/trading/master', { method: 'POST', body: JSON.stringify(payload) }),

  // Slide 7 & Modules 07/08: Data Foundation, Real Sync & Reports
  dataFoundation: () => request<any>('/api/data/foundation'),
  dataProviders: () => request<any>('/api/data/providers'),
  syncRealData: (force = false) => request<any>(`/api/data/sync?force=${force ? 'true' : 'false'}`, { method: 'POST' }),
  dailyReport: () => request<any>('/api/reports/daily'),
};
