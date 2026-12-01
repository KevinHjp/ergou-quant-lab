import { useState } from 'react';
import { LayoutShell, type NavTab } from './components/LayoutShell';
import { WorkbenchView } from './views/WorkbenchView';
import { MarketHeatmapView } from './views/MarketHeatmapView';
import { StockResearchView } from './views/StockResearchView';
import { ResearchBacktestView } from './views/ResearchBacktestView';
import { PortfolioRiskView } from './views/PortfolioRiskView';
import { TradingCenterView } from './views/TradingCenterView';
import { SmartInvestmentView } from './views/SmartInvestmentView';
import { DataFoundationView } from './views/DataFoundationView';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('workbench');
  const [activeSymbol, setActiveSymbol] = useState('AAPL.US');

  const handleOpenStock = (symbol: string) => {
    setActiveSymbol(symbol);
    setActiveTab('stock');
  };

  return (
    <LayoutShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onOpenStock={handleOpenStock}
    >
      {activeTab === 'workbench' && (
        <WorkbenchView onNavigate={setActiveTab} onOpenStock={handleOpenStock} />
      )}
      {activeTab === 'market' && <MarketHeatmapView onOpenStock={handleOpenStock} />}
      {activeTab === 'stock' && (
        <StockResearchView
          symbol={activeSymbol}
          onSelectSymbol={setActiveSymbol}
          onNavigate={setActiveTab}
        />
      )}
      {activeTab === 'research' && <ResearchBacktestView onOpenStock={handleOpenStock} />}
      {activeTab === 'smart' && <SmartInvestmentView onOpenStock={handleOpenStock} />}
      {activeTab === 'risk' && <PortfolioRiskView />}
      {activeTab === 'trading' && <TradingCenterView onOpenStock={handleOpenStock} />}
      {activeTab === 'data' && <DataFoundationView onNavigate={setActiveTab} />}
    </LayoutShell>
  );
}

export default App;
