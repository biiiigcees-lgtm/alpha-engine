import { EventEmitter } from 'events';

export interface MarketFeature {
  momentum: number;
  volatility: number;
  entropy: number;
  liquidity_pressure: number;
  acceleration: number;
  vwap_deviation: number;
}

export interface RegimeState {
  type: 'TRENDING_UP' | 'TRENDING_DOWN' | 'MEAN_REVERTING' | 'HIGH_VOLATILITY' | 'TRANSITION' | 'EXPIRY_RISK';
  confidence: number;
  duration: number;
  transition_probability: Record<string, number>;
}

export interface PredictionEvent {
  id: string;
  asset: 'BTC';
  market: 'UP_DOWN_15M';
  startTime: number;
  endTime: number;
  openPrice: number;
  currentPrice: number;
  status: 'PENDING' | 'ACTIVE' | 'LOCKED' | 'SETTLED';
}

export interface BayesianInference {
  probability_up: number;
  probability_down: number;
  confidence: number;
  regime_adjusted_probability: number;
  time_decay_factor: number;
}

export class BayesianInferenceEngine extends EventEmitter {
  private regimeHistory: RegimeState[] = [];
  private currentRegime: RegimeState;
  private transitionMatrix: Record<string, Record<string, number>> = {};
  
  // Bayesian priors for different market conditions
  private priors: Record<string, number> = {
    'TRENDING_UP': 0.25,
    'TRENDING_DOWN': 0.25,
    'MEAN_REVERTING': 0.2,
    'HIGH_VOLATILITY': 0.15,
    'TRANSITION': 0.1,
    'EXPIRY_RISK': 0.05
  };

  constructor() {
    super();
    this.initializeTransitionMatrix();
    this.currentRegime = {
      type: 'TRENDING_UP',
      confidence: 0.5,
      duration: 0,
      transition_probability: {}
    };
  }

  private initializeTransitionMatrix(): void {
    // Initialize transition probabilities between regimes
    const regimes = ['TRENDING_UP', 'TRENDING_DOWN', 'MEAN_REVERTING', 'HIGH_VOLATILITY', 'TRANSITION', 'EXPIRY_RISK'];
    
    regimes.forEach(from => {
      this.transitionMatrix[from] = {};
      regimes.forEach(to => {
        if (from === to) {
          this.transitionMatrix[from][to] = 0.6; // High probability of staying in same regime
        } else if (this.isTransitionRelated(from, to)) {
          this.transitionMatrix[from][to] = 0.25;
        } else {
          this.transitionMatrix[from][to] = 0.15 / (regimes.length - 2);
        }
      });
    });
  }

  private isTransitionRelated(from: string, to: string): boolean {
    const transitionGroups = [
      ['TRENDING_UP', 'TRENDING_DOWN'],
      ['MEAN_REVERTING', 'TRANSITION'],
      ['HIGH_VOLATILITY', 'EXPIRY_RISK']
    ];
    
    return transitionGroups.some(group => 
      group.includes(from) && group.includes(to)
    );
  }

  public updateRegime(features: MarketFeature): void {
    // Use Bayesian inference to update regime belief
    const newRegime = this.detectRegime(features);
    const updatedConfidence = this.updateRegimeConfidence(newRegime, features);
    
    this.currentRegime = {
      type: newRegime,
      confidence: updatedConfidence,
      duration: this.currentRegime.type === newRegime ? this.currentRegime.duration + 1 : 0,
      transition_probability: this.transitionMatrix[this.currentRegime.type] || {}
    };

    this.regimeHistory.push({ ...this.currentRegime });
    this.emit('regimeUpdate', this.currentRegime);
  }

  private detectRegime(features: MarketFeature): RegimeState['type'] {
    const { momentum, volatility, entropy, liquidity_pressure, acceleration, vwap_deviation } = features;
    
    // Decision tree for regime detection
    if (volatility > 2.5 && entropy > 0.8) {
      return 'HIGH_VOLATILITY';
    }
    
    if (Math.abs(momentum) > 1.5 && volatility > 1.8) {
      return 'TRANSITION';
    }
    
    if (Math.abs(acceleration) > 0.5 && liquidity_pressure < -1.0) {
      return 'EXPIRY_RISK';
    }
    
    if (Math.abs(momentum) < 0.3 && volatility < 1.2) {
      return 'MEAN_REVERTING';
    }
    
    if (momentum > 0.8 && volatility < 1.5 && vwap_deviation > 0.02) {
      return 'TRENDING_UP';
    }
    
    if (momentum < -0.8 && volatility < 1.5 && vwap_deviation > 0.02) {
      return 'TRENDING_DOWN';
    }
    
    // Default to transition if unclear
    return 'TRANSITION';
  }

  private updateRegimeConfidence(regime: RegimeState['type'], features: MarketFeature): number {
    // Bayesian updating using market features as evidence
    const prior = this.priors[regime];
    const likelihood = this.calculateLikelihood(regime, features);
    
    // Apply Bayesian updating
    const posterior = (prior * likelihood) / (prior * likelihood + (1 - prior) * (1 - likelihood));
    
    // Smooth confidence update
    const smoothingFactor = 0.3;
    const updatedConfidence = this.currentRegime.confidence * (1 - smoothingFactor) + posterior * smoothingFactor;
    
    return Math.max(0.1, Math.min(0.95, updatedConfidence));
  }

  private calculateLikelihood(regime: RegimeState['type'], features: MarketFeature): number {
    const { momentum, volatility, entropy, liquidity_pressure, acceleration, vwap_deviation } = features;
    
    switch (regime) {
      case 'TRENDING_UP':
        return Math.max(0, (momentum * 0.4 + (1 - Math.abs(vwap_deviation)) * 0.3) * (volatility < 1.5 ? 1.2 : 0.8));
      
      case 'TRENDING_DOWN':
        return Math.max(0, (-momentum * 0.4 + (1 - Math.abs(vwap_deviation)) * 0.3) * (volatility < 1.5 ? 1.2 : 0.8));
      
      case 'MEAN_REVERTING':
        return Math.max(0, (1 - Math.abs(momentum)) * 0.5 * (volatility > 2.0 ? 0.7 : 1.0) * (entropy < 0.5 ? 1.1 : 0.9));
      
      case 'HIGH_VOLATILITY':
        return Math.max(0, volatility * 0.6 * entropy * 1.2 * (liquidity_pressure > 0.5 ? 0.8 : 1.0));
      
      case 'TRANSITION':
        return Math.max(0, Math.abs(acceleration) * 0.7 * entropy * 0.9);
      
      case 'EXPIRY_RISK':
        return Math.max(0, Math.abs(liquidity_pressure) * 0.8 * (volatility > 2.0 ? 1.1 : 0.9));
      
      default:
        return 0.1;
    }
  }

  public computeInference(
    features: MarketFeature,
    eventTimeToExpiry: number,
    currentTime: number
  ): BayesianInference {
    const timeRemaining = eventTimeToExpiry - currentTime;
    const timeDecayRate = 0.05; // k = 0.05 for exponential decay
    const timeDecayFactor = Math.exp(-timeDecayRate * Math.max(0, timeRemaining / 60000)); // Convert to minutes
    
    // Get base probabilities from Bayesian model
    const baseProb = this.getBaseProbability(features);
    
    // Apply time decay
    const timeAdjustedProb = baseProb * timeDecayFactor;
    
    // Regime adjustment
    const regimeMultiplier = this.getRegimeMultiplier();
    const regimeAdjustedProbability = timeAdjustedProb * regimeMultiplier;
    
    const confidence = this.calculateConfidence(features, timeDecayFactor);
    
    return {
      probability_up: regimeAdjustedProbability,
      probability_down: 1 - regimeAdjustedProbability,
      confidence,
      regime_adjusted_probability: regimeAdjustedProbability,
      time_decay_factor: timeDecayFactor
    };
  }

  private getBaseProbability(features: MarketFeature): number {
    // Base probability from current market state
    const { momentum, volatility, entropy } = features;
    
    // Normalize features to [0, 1] range
    const normalizedMomentum = Math.max(-1, Math.min(1, momentum / 2));
    const normalizedVolatility = Math.max(0, Math.min(1, volatility / 3));
    const normalizedEntropy = Math.max(0, Math.min(1, entropy));
    
    // Weighted combination for base probability
    const momentumWeight = 0.4;
    const volatilityWeight = 0.3;
    const entropyWeight = 0.2;
    const baseBias = 0.1; // Slight upward bias
    
    const baseProbability = (
      normalizedMomentum * momentumWeight +
      normalizedVolatility * volatilityWeight +
      normalizedEntropy * entropyWeight +
      baseBias
    );
    
    return Math.max(0, Math.min(1, baseProbability));
  }

  private getRegimeMultiplier(): number {
    // Regime-based adjustment factors
    switch (this.currentRegime.type) {
      case 'TRENDING_UP':
        return 1.2; // Trend following amplifies signals
      case 'TRENDING_DOWN':
        return 1.2;
      case 'MEAN_REVERTING':
        return 0.8; // Mean reversion reduces signal strength
      case 'HIGH_VOLATILITY':
        return 0.6; // High volatility reduces confidence
      case 'TRANSITION':
        return 0.7; // Transition periods are uncertain
      case 'EXPIRY_RISK':
        return 0.1; // Expiry risk blocks signals
      default:
        return 1.0;
    }
  }

  private calculateConfidence(features: MarketFeature, timeDecayFactor: number): number {
    // Confidence based on feature stability and time decay
    const { momentum, volatility, entropy } = features;
    
    const stabilityScore = Math.max(0, 1 - (volatility * 0.3 + entropy * 0.2));
    const regimeStability = Math.max(0.5, this.currentRegime.confidence);
    
    const baseConfidence = stabilityScore * regimeStability;
    const timeAdjustedConfidence = baseConfidence * timeDecayFactor;
    
    return Math.max(0.1, Math.min(0.95, timeAdjustedConfidence));
  }

  public getCurrentRegime(): RegimeState {
    return { ...this.currentRegime };
  }

  public getRegimeHistory(): RegimeState[] {
    return [...this.regimeHistory];
  }

  public isInExpiryRisk(): boolean {
    return this.currentRegime.type === 'EXPIRY_RISK';
  }

  public getTransitionProbabilities(): Record<string, number> {
    return this.transitionMatrix[this.currentRegime.type] || {};
  }
}
