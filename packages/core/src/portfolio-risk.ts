import { EventEmitter } from 'events';

export interface Position {
  id: string;
  asset: 'BTC';
  size: number;
  entry_price: number;
  current_price: number;
  unrealized_pnl: number;
  realized_pnl: number;
  side: 'long' | 'short';
  strategy: 'bayesian' | 'cross_market' | 'reinforcement';
  confidence: number;
  regime: string;
  timestamp: number;
  risk_score: number;
}

export interface RiskMetrics {
  total_exposure: number;
  max_drawdown: number;
  current_drawdown: number;
  sharpe_ratio: number;
  win_rate: number;
  var_95: number; // 95% VaR
  daily_pnl: number;
  volatility: number;
  beta: number;
}

export interface RiskConstraints {
  max_position_size: number;
  max_total_exposure: number;
  max_drawdown_limit: number;
  volatility_spike_threshold: number;
  regime_risk_multiplier: Record<string, number>;
}

export class PortfolioRiskEngine extends EventEmitter {
  private positions: Map<string, Position> = new Map();
  private tradeHistory: Position[] = [];
  private riskMetrics: RiskMetrics;
  private constraints: RiskConstraints;
  private totalCapital: number = 100000; // $100K default
  
  constructor() {
    super();
    this.initializeConstraints();
    this.initializeMetrics();
  }

  private initializeConstraints(): void {
    this.constraints = {
      max_position_size: this.totalCapital * 0.1, // 10% per position
      max_total_exposure: this.totalCapital * 0.5, // 50% total exposure
      max_drawdown_limit: this.totalCapital * 0.15, // 15% max drawdown
      volatility_spike_threshold: 3.0, // 300% annual volatility
      regime_risk_multiplier: {
        'TRENDING_UP': 1.2, // Amplify trend following
        'TRENDING_DOWN': 1.2,
        'MEAN_REVERTING': 0.8, // Reduce mean reversion
        'HIGH_VOLATILITY': 0.6, // Reduce high volatility exposure
        'TRANSITION': 0.7, // Reduce transition exposure
        'EXPIRY_RISK': 0.1 // Minimal exposure near expiry
      }
    };
  }

  private initializeMetrics(): void {
    this.riskMetrics = {
      total_exposure: 0,
      max_drawdown: 0,
      current_drawdown: 0,
      sharpe_ratio: 0,
      win_rate: 0,
      var_95: 0,
      daily_pnl: 0,
      volatility: 0.02, // Default 2% daily vol
      beta: 1.0
    };
  }

  public calculatePositionSize(
    confidence: number,
    regime: string,
    volatility: number,
    alpha_health: number = 1.0
  ): number {
    // Dynamic position sizing based on Kelly Criterion with regime adjustment
    const baseKelly = this.calculateKellyFraction(confidence, volatility);
    const regimeMultiplier = this.constraints.regime_risk_multiplier[regime] || 1.0;
    const adjustedKelly = baseKelly * regimeMultiplier * alpha_health;
    
    // Apply position size limits
    const maxSize = this.constraints.max_position_size;
    const riskAdjustedSize = adjustedKelly * this.totalCapital;
    
    return Math.min(riskAdjustedSize, maxSize);
  }

  private calculateKellyFraction(confidence: number, volatility: number): number {
    // Simplified Kelly: f = (bp - b*q) / σ²
    // Assuming edge = confidence * 0.05, risk_free_rate = 0
    const edge = confidence * 0.05;
    const kellyFraction = edge / (volatility * volatility);
    
    return Math.max(0, Math.min(0.25, kellyFraction)); // Cap at 25% of capital
  }

  public calculateRiskScore(position: Position): number {
    // Risk score based on multiple factors
    let riskScore = 0;
    
    // Size risk (0-30 points)
    const sizeRatio = Math.abs(position.size) / this.constraints.max_position_size;
    riskScore += sizeRatio * 30;
    
    // Volatility risk (0-25 points)
    if (this.riskMetrics.volatility > 0.03) {
      riskScore += 25;
    } else if (this.riskMetrics.volatility > 0.02) {
      riskScore += 15;
    } else {
      riskScore += 5;
    }
    
    // Regime risk (0-20 points)
    const regimeRisk = this.constraints.regime_risk_multiplier[position.regime] || 1.0;
    if (regimeRisk < 0.8) {
      riskScore += 20;
    } else if (regimeRisk < 1.0) {
      riskScore += 10;
    }
    
    // Confidence risk (0-25 points)
    if (position.confidence < 0.6) {
      riskScore += 25;
    } else if (position.confidence < 0.8) {
      riskScore += 10;
    }
    
    return Math.min(100, riskScore);
  }

  public addPosition(position: Omit<Position, 'id' | 'timestamp'>): string {
    const id = `pos_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const newPosition: Position = {
      ...position,
      id,
      timestamp: Date.now(),
      risk_score: this.calculateRiskScore(position as Position)
    };
    
    this.positions.set(id, newPosition);
    this.updateRiskMetrics();
    this.emit('positionAdded', newPosition);
    
    return id;
  }

  public updatePosition(id: string, updates: Partial<Position>): boolean {
    const position = this.positions.get(id);
    if (!position) return false;
    
    const updatedPosition = { ...position, ...updates, risk_score: this.calculateRiskScore(position as Position) };
    this.positions.set(id, updatedPosition);
    this.updateRiskMetrics();
    this.emit('positionUpdated', updatedPosition);
    
    return true;
  }

  public closePosition(id: string): boolean {
    const position = this.positions.get(id);
    if (!position) return false;
    
    // Calculate realized PnL
    const realizedPnL = (position.current_price - position.entry_price) * position.size;
    
    const closedPosition: Position = {
      ...position,
      realized_pnl: position.realized_pnl + realizedPnL,
      timestamp: Date.now()
    };
    
    this.positions.set(id, closedPosition);
    this.tradeHistory.push(closedPosition);
    this.positions.delete(id);
    this.updateRiskMetrics();
    this.emit('positionClosed', closedPosition);
    
    return true;
  }

  public getPositions(): Position[] {
    return Array.from(this.positions.values());
  }

  public getPosition(id: string): Position | undefined {
    return this.positions.get(id);
  }

  private updateRiskMetrics(): void {
    const positions = Array.from(this.positions.values());
    const activePositions = positions.filter(p => !p.realized_pnl || p.realized_pnl === 0);
    
    // Calculate total exposure
    this.riskMetrics.total_exposure = activePositions.reduce((sum, p) => sum + Math.abs(p.size * p.current_price), 0);
    
    // Calculate unrealized PnL
    const unrealizedPnL = activePositions.reduce((sum, p) => sum + p.unrealized_pnl, 0);
    
    // Update daily PnL
    this.riskMetrics.daily_pnl = this.calculateDailyPnL();
    
    // Calculate drawdown
    const runningPnL = this.calculateRunningPnL();
    const peak = Math.max(...runningPnL, 0);
    const current = runningPnL[runningPnL.length - 1] || 0;
    this.riskMetrics.current_drawdown = peak - current;
    this.riskMetrics.max_drawdown = Math.max(this.riskMetrics.max_drawdown, this.riskMetrics.current_drawdown);
    
    // Calculate win rate
    const closedPositions = this.tradeHistory.filter(p => p.realized_pnl !== 0);
    const winningPositions = closedPositions.filter(p => p.realized_pnl > 0);
    this.riskMetrics.win_rate = closedPositions.length > 0 ? winningPositions.length / closedPositions.length : 0;
    
    // Calculate Sharpe ratio (simplified)
    if (this.tradeHistory.length > 20) {
      const returns = this.tradeHistory.slice(-20).map(p => p.realized_pnl / (p.entry_price * Math.abs(p.size)));
      const avgReturn = returns.reduce((sum, r) => sum + r, 0) / returns.length;
      const returnStd = Math.sqrt(returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length);
      this.riskMetrics.sharpe_ratio = avgReturn / (returnStd || 0.01);
    }
    
    // Calculate VaR (95%)
    const returns = this.tradeHistory.map(p => p.realized_pnl / (p.entry_price * Math.abs(p.size)));
    returns.sort((a, b) => a - b);
    const var95 = returns[Math.floor(returns.length * 0.05)] || 0;
    this.riskMetrics.var_95 = var95;
    
    // Update volatility estimate
    this.riskMetrics.volatility = this.estimateVolatility();
    
    this.emit('riskUpdate', this.riskMetrics);
  }

  private calculateDailyPnL(): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Start of day
    
    return this.tradeHistory
      .filter(p => {
        const tradeDate = new Date(p.timestamp);
        tradeDate.setHours(0, 0, 0, 0);
        return tradeDate.getTime() === today.getTime();
      })
      .reduce((sum, p) => sum + p.realized_pnl, 0);
  }

  private calculateRunningPnL(): number[] {
    let runningPnL = [0];
    let cumulativePnL = 0;
    
    const sortedHistory = [...this.tradeHistory].sort((a, b) => a.timestamp - b.timestamp);
    
    for (const position of sortedHistory) {
      cumulativePnL += position.realized_pnl;
      runningPnL.push(cumulativePnL);
    }
    
    return runningPnL;
  }

  private estimateVolatility(): number {
    // Estimate volatility from recent price movements
    if (this.tradeHistory.length < 10) return 0.02;
    
    const returns = this.tradeHistory.slice(-20).map(p => p.realized_pnl / (p.entry_price * Math.abs(p.size)));
    const mean = returns.reduce((sum, r) => sum + r, 0) / returns.length;
    const variance = returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length;
    
    return Math.sqrt(variance) * Math.sqrt(252); // Annualized
  }

  public getRiskMetrics(): RiskMetrics {
    return { ...this.riskMetrics };
  }

  public getConstraints(): RiskConstraints {
    return { ...this.constraints };
  }

  public updateConstraints(updates: Partial<RiskConstraints>): void {
    this.constraints = { ...this.constraints, ...updates };
    this.updateRiskMetrics();
    this.emit('constraintsUpdated', this.constraints);
  }

  public getTradeHistory(): Position[] {
    return [...this.tradeHistory];
  }

  public isInRiskLimitBreach(): boolean {
    return (
      this.riskMetrics.total_exposure > this.constraints.max_total_exposure ||
      this.riskMetrics.current_drawdown > this.constraints.max_drawdown_limit ||
      this.riskMetrics.volatility > this.constraints.volatility_spike_threshold
    );
  }

  public getRegimeRiskMultiplier(regime: string): number {
    return this.constraints.regime_risk_multiplier[regime] || 1.0;
  }

  public shouldBlockTrades(): boolean {
    // Block trades in EXPIRY_RISK regime or if risk limits breached
    const positions = Array.from(this.positions.values());
    const expiryRiskPositions = positions.filter(p => p.regime === 'EXPIRY_RISK');
    
    return expiryRiskPositions.length > 0 || this.isInRiskLimitBreach();
  }

  public getCapitalAllocation(): {
    allocated: number;
    available: number;
    at_risk: number;
  } {
    const allocated = this.riskMetrics.total_exposure;
    const available = this.totalCapital - allocated;
    const atRisk = this.riskMetrics.current_drawdown > 0 ? this.riskMetrics.current_drawdown : 0;
    
    return { allocated, available, atRisk };
  }
}
