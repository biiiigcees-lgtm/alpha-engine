import { EventEmitter } from 'events';

export interface FeatureVector {
  timestamp: number;
  event_id?: string;
  features: {
    momentum: number;
    volatility: number;
    entropy: number;
    liquidity_pressure: number;
    acceleration: number;
    vwap_deviation: number;
    price_change: number;
    volume_ratio: number;
  };
  metadata?: {
    source: 'binance' | 'kalshi' | 'internal';
    regime?: string;
    confidence?: number;
  };
}

export interface MarketState {
  price: number;
  volume: number;
  bid: number;
  ask: number;
  timestamp: number;
  spread: number;
  mid_price: number;
}

export interface EventSignal {
  id: string;
  asset: 'BTC';
  market: 'UP_DOWN_15M';
  probability_up: number;
  probability_down: number;
  confidence: number;
  regime_adjusted_probability: number;
  time_decay_factor: number;
  features: FeatureVector;
  timestamp: number;
}

export class FeatureStore extends EventEmitter {
  private featureHistory: FeatureVector[] = [];
  private marketState: MarketState | null = null;
  private eventSignals: EventSignal[] = [];
  private readonly maxHistorySize = 10000; // Keep last 10k features
  
  // Feature computation windows
  private readonly momentumWindow = 20; // 20 periods for momentum
  private readonly volatilityWindow = 50; // 50 periods for volatility
  private readonly entropyWindow = 100; // 100 periods for entropy
  private readonly volumeWindow = 50; // 50 periods for volume analysis

  constructor() {
    super();
    // Clean up old features periodically
    setInterval(() => this.cleanup(), 60000); // Every minute
  }

  public updateMarketState(state: MarketState): void {
    this.marketState = state;
    this.computeAndStoreFeatures();
  }

  private computeAndStoreFeatures(): void {
    if (!this.marketState) return;

    const features = this.computeFeatures(this.marketState);
    const featureVector: FeatureVector = {
      timestamp: Date.now(),
      features,
      metadata: {
        source: 'binance',
        confidence: 0.8 // Base confidence for raw features
      }
    };

    this.featureHistory.push(featureVector);
    this.emit('featureUpdate', featureVector);
    
    // Trim history if needed
    if (this.featureHistory.length > this.maxHistorySize) {
      this.featureHistory = this.featureHistory.slice(-this.maxHistorySize);
    }
  }

  private computeFeatures(market: MarketState): FeatureVector['features'] {
    const priceHistory = this.getRecentPrices();
    
    if (priceHistory.length < this.momentumWindow) {
      return this.getDefaultFeatures();
    }

    // Calculate momentum
    const momentum = this.calculateMomentum(priceHistory);
    
    // Calculate volatility
    const volatility = this.calculateVolatility(priceHistory);
    
    // Calculate entropy (market randomness)
    const entropy = this.calculateEntropy(priceHistory);
    
    // Calculate liquidity pressure
    const liquidityPressure = this.calculateLiquidityPressure(market);
    
    // Calculate acceleration
    const acceleration = this.calculateAcceleration(priceHistory);
    
    // Calculate VWAP deviation
    const vwapDeviation = this.calculateVWAPDeviation(priceHistory, market.volume);
    
    // Calculate price change
    const priceChange = this.calculatePriceChange(priceHistory);
    
    // Calculate volume ratio
    const volumeRatio = this.calculateVolumeRatio(market.volume);

    return {
      momentum,
      volatility,
      entropy,
      liquidity_pressure: liquidityPressure,
      acceleration,
      vwap_deviation: vwapDeviation,
      price_change: priceChange,
      volume_ratio: volumeRatio
    };
  }

  private calculateMomentum(prices: number[]): number {
    if (prices.length < this.momentumWindow) return 0;
    
    const recent = prices.slice(-this.momentumWindow);
    const older = prices.slice(-this.momentumWindow * 2, -this.momentumWindow);
    
    if (older.length === 0) return 0;
    
    const recentAvg = recent.reduce((sum, p) => sum + p, 0) / recent.length;
    const olderAvg = older.reduce((sum, p) => sum + p, 0) / older.length;
    
    return (recentAvg - olderAvg) / olderAvg;
  }

  private calculateVolatility(prices: number[]): number {
    if (prices.length < this.volatilityWindow) return 0;
    
    const recent = prices.slice(-this.volatilityWindow);
    const returns = [];
    
    for (let i = 1; i < recent.length; i++) {
      returns.push((recent[i] - recent[i-1]) / recent[i-1]);
    }
    
    const mean = returns.reduce((sum, r) => sum + r, 0) / returns.length;
    const variance = returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length;
    
    return Math.sqrt(variance) * Math.sqrt(252); // Annualized volatility
  }

  private calculateEntropy(prices: number[]): number {
    if (prices.length < this.entropyWindow) return 0;
    
    const recent = prices.slice(-this.entropyWindow);
    const returns = [];
    
    for (let i = 1; i < recent.length; i++) {
      returns.push((recent[i] - recent[i-1]) / recent[i-1]);
    }
    
    // Normalize returns into bins
    const bins = 10;
    const binWidth = 0.01; // 1% bins
    const binCounts = new Array(bins).fill(0);
    
    returns.forEach(r => {
      const binIndex = Math.min(bins - 1, Math.max(0, Math.floor((r + 1) / binWidth)));
      binCounts[binIndex]++;
    });
    
    // Calculate entropy
    const totalReturns = returns.length;
    const entropy = -binCounts.reduce((sum, count) => {
      const probability = count / totalReturns;
      return sum + (probability * Math.log2(probability));
    }, 0);
    
    return Math.max(0, entropy / 8); // Normalize to [0, 1]
  }

  private calculateLiquidityPressure(market: MarketState): number {
    // Liquidity pressure based on spread and volume
    const spreadPressure = market.spread / market.mid_price;
    const volumePressure = Math.log(market.volume / Math.max(1, this.getAverageVolume()));
    
    return -(spreadPressure * 0.6 + volumePressure * 0.4);
  }

  private calculateAcceleration(prices: number[]): number {
    if (prices.length < this.momentumWindow) return 0;
    
    const momentums = [];
    for (let window = 5; window <= this.momentumWindow; window += 5) {
      if (prices.length < window) continue;
      
      const recent = prices.slice(-window);
      const older = prices.slice(-window * 2, -window);
      
      if (older.length === 0) continue;
      
      const recentMomentum = this.calculateMomentum(recent);
      const olderMomentum = this.calculateMomentum(older);
      
      momentums.push(recentMomentum - olderMomentum);
    }
    
    if (momentums.length === 0) return 0;
    
    return momentums.reduce((sum, m) => sum + m, 0) / momentums.length;
  }

  private calculateVWAPDeviation(prices: number[], volume: number): number {
    if (prices.length < this.volumeWindow) return 0;
    
    const recent = prices.slice(-this.volumeWindow);
    const recentVolume = volume; // Simplified - in reality, track volume history
    
    // Calculate VWAP
    const vwap = recent.reduce((sum, price, i) => {
      return sum + price * (recentVolume / recent.length);
    }, 0) / recent.reduce((sum, _, i) => sum + recentVolume / recent.length, 0);
    
    // Calculate deviation from VWAP
    const currentPrice = recent[recent.length - 1];
    return (currentPrice - vwap) / vwap;
  }

  private calculatePriceChange(prices: number[]): number {
    if (prices.length < 2) return 0;
    const current = prices[prices.length - 1];
    const previous = prices[prices.length - 2];
    return (current - previous) / previous;
  }

  private calculateVolumeRatio(currentVolume: number): number {
    const avgVolume = this.getAverageVolume();
    return avgVolume > 0 ? currentVolume / avgVolume : 1;
  }

  private getAverageVolume(): number {
    // Simplified average volume calculation
    return 1000000; // Default average volume
  }

  private getDefaultFeatures(): FeatureVector['features'] {
    return {
      momentum: 0,
      volatility: 0.02,
      entropy: 0.5,
      liquidity_pressure: 0,
      acceleration: 0,
      vwap_deviation: 0,
      price_change: 0,
      volume_ratio: 1
    };
  }

  private getRecentPrices(): number[] {
    // Return recent prices from feature history
    return this.featureHistory
      .slice(-this.volatilityWindow * 2)
      .map(f => f.features.momentum !== undefined ? 0.01 : 0); // Extract approximate prices
  }

  public addEventSignal(signal: EventSignal): void {
    this.eventSignals.push(signal);
    this.emit('eventSignal', signal);
    
    // Keep only recent signals
    if (this.eventSignals.length > 1000) {
      this.eventSignals = this.eventSignals.slice(-1000);
    }
  }

  public getLatestFeatures(): FeatureVector | null {
    return this.featureHistory.length > 0 ? this.featureHistory[this.featureHistory.length - 1] : null;
  }

  public getFeatureHistory(limit?: number): FeatureVector[] {
    return limit ? this.featureHistory.slice(-limit) : [...this.featureHistory];
  }

  public getEventSignals(limit?: number): EventSignal[] {
    return limit ? this.eventSignals.slice(-limit) : [...this.eventSignals];
  }

  public getMarketState(): MarketState | null {
    return this.marketState;
  }

  private cleanup(): void {
    // Remove old features to prevent memory leaks
    const cutoffTime = Date.now() - 24 * 60 * 60 * 1000; // 24 hours ago
    
    this.featureHistory = this.featureHistory.filter(f => f.timestamp > cutoffTime);
    this.eventSignals = this.eventSignals.filter(s => s.timestamp > cutoffTime);
  }
}
