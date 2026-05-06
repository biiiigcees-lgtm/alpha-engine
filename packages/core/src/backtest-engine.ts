import { EventEmitter } from 'events';

export interface BacktestConfig {
  startDate: string;
  endDate: string;
  initialCapital: number;
  commission: number;
  slippage: number;
  marketImpact: boolean;
  regimeFilter?: string[];
  strategyFilter?: string[];
}

export interface BacktestResult {
  totalReturn: number;
  sharpeRatio: number;
  maxDrawdown: number;
  winRate: number;
  totalTrades: number;
  profitableTrades: number;
  averageWin: number;
  averageLoss: number;
  profitFactor: number;
  calmarRatio: number;
  sortinoRatio: number;
  dailyReturns: number[];
  equityCurve: number[];
  metrics: {
    totalCommissions: number;
    totalSlippage: number;
    averageTradeDuration: number;
    bestTrade: {
      pnl: number;
      date: string;
      strategy: string;
    };
    worstTrade: {
      pnl: number;
      date: string;
      strategy: string;
    };
    regimePerformance: Record<string, {
      return: number;
      winRate: number;
      sharpe: number;
      trades: number;
    }>;
  };
}

export interface Trade {
  id: string;
  timestamp: number;
  type: 'buy' | 'sell';
  asset: 'BTC';
  ticker: string;
  price: number;
  size: number;
  commission: number;
  slippage: number;
  pnl: number;
  strategy: string;
  confidence: number;
  regime: string;
  duration: number; // in minutes
  riskScore: number;
}

export class BacktestEngine extends EventEmitter {
  private config: BacktestConfig;
  private trades: Trade[] = [];
  private currentCapital: number;
  private currentEquity: number;
  private peakEquity: number;
  private peakIndex: number = 0;
  private dailyReturns: number[] = [];
  private regimePerformance: Record<string, any> = {};

  constructor(config: BacktestConfig) {
    super();
    this.config = config;
    this.currentCapital = config.initialCapital;
    this.currentEquity = config.initialCapital;
    this.peakEquity = config.initialCapital;
  }

  public async runBacktest(
    priceData: Array<{ timestamp: number; price: number }>,
    signalData: Array<{ timestamp: number; signal: any; confidence: number; regime: string }>
  ): Promise<BacktestResult> {
    console.log('[backtest] Starting comprehensive backtest...');
    
    this.trades = [];
    this.currentCapital = this.config.initialCapital;
    this.currentEquity = this.config.initialCapital;
    this.peakEquity = this.config.initialCapital;
    this.peakIndex = 0;
    this.dailyReturns = [];
    this.regimePerformance = {};

    // Process signals and generate trades
    for (let i = 0; i < signalData.length; i++) {
      const signal = signalData[i];
      const price = priceData.find(p => Math.abs(p.timestamp - signal.timestamp) < 5 * 60 * 1000); // Within 5 minutes
      
      if (!price) continue;

      const trade = await this.processSignal(signal, price);
      if (trade) {
        this.trades.push(trade);
        this.updateEquity(trade);
        this.emit('trade', trade);
      }
    }

    // Calculate comprehensive metrics
    const result = this.calculateMetrics();
    
    console.log('[backtest] Backtest completed:', result);
    this.emit('complete', result);
    
    return result;
  }

  private async processSignal(
    signal: any,
    price: { timestamp: number; price: number }
  ): Promise<Trade | null> {
    const { type, confidence, regime } = signal;
    
    // Apply strategy and regime filters
    if (this.config.strategyFilter && !this.config.strategyFilter.includes(type)) {
      return null;
    }
    
    if (this.config.regimeFilter && !this.config.regimeFilter.includes(regime)) {
      return null;
    }

    // Skip low confidence signals
    if (confidence < 0.5) {
      return null;
    }

    // Determine trade parameters based on strategy
    const tradeSize = this.calculatePositionSize(confidence, regime);
    const side = this.determineTradeSide(type, price.price);
    
    // Calculate costs
    const commission = tradeSize * price.price * this.config.commission;
    const slippage = tradeSize * price.price * this.config.slippage;
    const totalCost = commission + slippage;

    // Execute trade
    const trade: Trade = {
      id: `trade_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: signal.timestamp,
      type: side,
      asset: 'BTC',
      ticker: 'BTCUSDT',
      price: price.price,
      size: tradeSize,
      commission,
      slippage,
      pnl: 0, // Will be calculated when position closes
      strategy: type,
      confidence,
      regime,
      duration: 0,
      riskScore: this.calculateRiskScore(confidence, regime)
    };

    return trade;
  }

  private determineTradeSide(signalType: string, price: number): 'buy' | 'sell' {
    // Simplified side determination based on signal type
    const bullishSignals = ['bayesian_buy', 'cross_market_buy', 'reinforcement_buy'];
    const bearishSignals = ['bayesian_sell', 'cross_market_sell', 'reinforcement_sell'];
    
    if (bullishSignals.includes(signalType)) {
      return 'buy';
    } else if (bearishSignals.includes(signalType)) {
      return 'sell';
    } else {
      return Math.random() > 0.5 ? 'buy' : 'sell';
    }
  }

  private calculatePositionSize(confidence: number, regime: string): number {
    // Dynamic position sizing based on confidence and regime
    const baseSize = this.currentCapital * 0.02; // 2% base position size
    
    // Regime adjustments
    const regimeMultipliers = {
      'TRENDING_UP': 1.2,
      'TRENDING_DOWN': 1.2,
      'MEAN_REVERTING': 0.8,
      'HIGH_VOLATILITY': 0.6,
      'TRANSITION': 0.7,
      'EXPIRY_RISK': 0.3
    };
    
    const regimeMultiplier = regimeMultipliers[regime] || 1.0;
    
    // Confidence adjustment
    const confidenceMultiplier = Math.max(0.5, confidence);
    
    const adjustedSize = baseSize * regimeMultiplier * confidenceMultiplier;
    
    return Math.max(100, Math.min(adjustedSize, this.currentCapital * 0.1)); // Max 10% position
  }

  private calculateRiskScore(confidence: number, regime: string): number {
    let riskScore = 0;
    
    // Confidence risk (0-30 points)
    if (confidence < 0.6) {
      riskScore += (0.6 - confidence) * 50;
    }
    
    // Regime risk (0-25 points)
    const regimeRisk = {
      'HIGH_VOLATILITY': 25,
      'TRANSITION': 20,
      'EXPIRY_RISK': 15,
      'MEAN_REVERTING': 10,
      'TRENDING_UP': 5,
      'TRENDING_DOWN': 5
    };
    
    riskScore += regimeRisk[regime] || 0;
    
    return Math.min(100, riskScore);
  }

  private updateEquity(trade: Trade): void {
    const pnl = this.calculatePnL(trade);
    trade.pnl = pnl;
    
    // Update capital and equity
    this.currentCapital += pnl;
    this.currentEquity += pnl;
    
    // Track peak equity
    if (this.currentEquity > this.peakEquity) {
      this.peakEquity = this.currentEquity;
      this.peakIndex = this.trades.length;
    }
    
    // Calculate daily return
    this.updateDailyReturns();
  }

  private calculatePnL(trade: Trade): number {
    if (trade.type === 'buy') {
      return (trade.price - trade.commission - trade.slippage - trade.price) * trade.size;
    } else {
      return (trade.price + trade.commission + trade.slippage - trade.price) * trade.size;
    }
  }

  private updateDailyReturns(): void {
    if (this.trades.length < 2) return;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const todaysTrades = this.trades.filter(trade => {
      const tradeDate = new Date(trade.timestamp);
      tradeDate.setHours(0, 0, 0, 0);
      return tradeDate.getTime() === today.getTime();
    });
    
    if (todaysTrades.length === 0) return;
    
    const dailyPnL = todaysTrades.reduce((sum, trade) => sum + trade.pnl, 0);
    const dailyReturn = dailyPnL / this.config.initialCapital;
    
    this.dailyReturns.push(dailyReturn);
  }

  private calculateMetrics(): BacktestResult {
    if (this.trades.length === 0) {
      return this.getEmptyResult();
    }

    // Calculate basic metrics
    const totalReturn = (this.currentEquity - this.config.initialCapital) / this.config.initialCapital;
    const profitableTrades = this.trades.filter(t => t.pnl > 0).length;
    const winRate = profitableTrades / this.trades.length;
    
    // Calculate daily returns for Sharpe
    const dailyReturns = this.calculateDailyReturns();
    const avgDailyReturn = dailyReturns.reduce((sum, r) => sum + r, 0) / dailyReturns.length;
    const dailyReturnStd = Math.sqrt(
      dailyReturns.reduce((sum, r) => sum + Math.pow(r - avgDailyReturn, 2), 0) / dailyReturns.length
    );
    const sharpeRatio = dailyReturnStd > 0 ? (avgDailyReturn / dailyReturnStd) * Math.sqrt(252) : 0;

    // Calculate drawdown
    const runningEquity = this.calculateRunningEquity();
    const peak = Math.max(...runningEquity, this.config.initialCapital);
    const currentDrawdown = peak - runningEquity[runningEquity.length - 1];
    const maxDrawdown = Math.max(...runningEquity.map((equity, index) => peak - equity));

    // Calculate advanced metrics
    const winningTrades = this.trades.filter(t => t.pnl > 0);
    const losingTrades = this.trades.filter(t => t.pnl <= 0);
    const avgWin = winningTrades.length > 0 ? winningTrades.reduce((sum, t) => sum + t.pnl, 0) / winningTrades.length : 0;
    const avgLoss = losingTrades.length > 0 ? Math.abs(losingTrades.reduce((sum, t) => sum + t.pnl, 0) / losingTrades.length) : 0;
    
    const profitFactor = avgWin > 0 ? avgWin / Math.abs(avgLoss) : 1;
    const calmarRatio = avgDailyReturn > 0 ? avgDailyReturn / (currentDrawdown / this.config.initialCapital) : 0;
    
    // Calculate Sortino ratio (downside deviation)
    const downsideReturns = dailyReturns.filter(r => r < avgDailyReturn);
    const downsideStd = Math.sqrt(
      downsideReturns.reduce((sum, r) => sum + Math.pow(r - avgDailyReturn, 2), 0) / downsideReturns.length
    );
    const sortinoRatio = avgDailyReturn > 0 ? avgDailyReturn / downsideStd : 0;

    // Generate equity curve
    const equityCurve = this.calculateRunningEquity();

    // Calculate regime-specific performance
    this.calculateRegimePerformance();

    // Get best and worst trades
    const sortedTrades = [...this.trades].sort((a, b) => b.pnl - a.pnl);
    const bestTrade = sortedTrades[0];
    const worstTrade = sortedTrades[sortedTrades.length - 1];

    // Calculate total costs
    const totalCommissions = this.trades.reduce((sum, t) => sum + t.commission, 0);
    const totalSlippage = this.trades.reduce((sum, t) => sum + t.slippage, 0);
    const avgDuration = this.trades.reduce((sum, t) => sum + t.duration, 0) / this.trades.length;

    return {
      totalReturn,
      sharpeRatio,
      maxDrawdown,
      winRate,
      totalTrades: this.trades.length,
      profitableTrades,
      averageWin: avgWin,
      averageLoss: avgLoss,
      profitFactor,
      calmarRatio,
      sortinoRatio,
      dailyReturns,
      equityCurve,
      metrics: {
        totalCommissions,
        totalSlippage,
        averageTradeDuration,
        bestTrade: {
          pnl: bestTrade.pnl,
          date: new Date(bestTrade.timestamp).toISOString().split('T')[0],
          strategy: bestTrade.strategy
        },
        worstTrade: {
          pnl: worstTrade.pnl,
          date: new Date(worstTrade.timestamp).toISOString().split('T')[0],
          strategy: worstTrade.strategy
        },
        regimePerformance: this.regimePerformance
      }
    };
  }

  private getEmptyResult(): BacktestResult {
    return {
      totalReturn: 0,
      sharpeRatio: 0,
      maxDrawdown: 0,
      winRate: 0,
      totalTrades: 0,
      profitableTrades: 0,
      averageWin: 0,
      averageLoss: 0,
      profitFactor: 0,
      calmarRatio: 0,
      sortinoRatio: 0,
      dailyReturns: [],
      equityCurve: [this.config.initialCapital],
      metrics: {
        totalCommissions: 0,
        totalSlippage: 0,
        averageTradeDuration: 0,
        bestTrade: { pnl: 0, date: '', strategy: '' },
        worstTrade: { pnl: 0, date: '', strategy: '' },
        regimePerformance: {}
      }
    };
  }

  private calculateRunningEquity(): number[] {
    const runningEquity = [this.config.initialCapital];
    let currentEquity = this.config.initialCapital;
    
    for (const trade of this.trades) {
      currentEquity += trade.pnl;
      runningEquity.push(currentEquity);
    }
    
    return runningEquity;
  }

  private calculateDailyReturns(): number[] {
    // Group trades by day
    const dailyPnLs = new Map<string, number>();
    
    for (const trade of this.trades) {
      const date = new Date(trade.timestamp).toISOString().split('T')[0];
      const currentPnL = dailyPnLs.get(date) || 0;
      dailyPnLs.set(date, currentPnL + trade.pnl);
    }
    
    return Array.from(dailyPnLs.values());
  }

  private calculateRegimePerformance(): void {
    // Group trades by regime
    const regimeTrades = new Map<string, Trade[]>();
    
    for (const trade of this.trades) {
      if (!regimeTrades.has(trade.regime)) {
        regimeTrades.set(trade.regime, []);
      }
      regimeTrades.get(trade.regime)!.push(trade);
    }
    
    // Calculate performance metrics by regime
    for (const [regime, trades] of regimeTrades.entries()) {
      const profitable = trades.filter(t => t.pnl > 0).length;
      const total = trades.length;
      const avgPnL = trades.reduce((sum, t) => sum + t.pnl, 0) / total;
      const avgReturn = avgPnL / (this.config.initialCapital * (total / 365)); // Annualized
      
      this.regimePerformance[regime] = {
        return: avgReturn,
        winRate: total > 0 ? profitable / total : 0,
        sharpe: this.calculateSharpe(trades),
        trades: total
      };
    }
  }

  private calculateSharpe(trades: Trade[]): number {
    if (trades.length < 2) return 0;
    
    const dailyReturns = trades.map(t => {
      const daysElapsed = t.duration / (24 * 60); // Convert minutes to days
      return t.pnl / (this.config.initialCapital * daysElapsed);
    });
    
    const avgReturn = dailyReturns.reduce((sum, r) => sum + r, 0) / dailyReturns.length;
    const returnStd = Math.sqrt(
      dailyReturns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / dailyReturns.length
    );
    
    return avgReturn / (returnStd || 0.01) * Math.sqrt(252); // Annualized Sharpe
  }

  public getTrades(): Trade[] {
    return [...this.trades];
  }

  public getConfig(): BacktestConfig {
    return { ...this.config };
  }

  public updateConfig(updates: Partial<BacktestConfig>): void {
    this.config = { ...this.config, ...updates };
    this.emit('configUpdated', this.config);
  }
}
