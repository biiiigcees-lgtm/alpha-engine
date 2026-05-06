import { EventEmitter } from 'events';

export interface AlphaDecayMetrics {
  alpha_health: number;
  decay_rate: number;
  time_constant: number;
  half_life: number;
  signal_strength: number;
  prediction_accuracy: number;
  regime_stability: number;
}

export interface AlphaDetectionConfig {
  initial_alpha: number;
  decay_constant: number;
  min_alpha_health: number;
  accuracy_threshold: number;
  stability_window: number;
  decay_mode: 'linear' | 'exponential' | 'adaptive';
  reset_threshold: number;
  reset_cooldown: number;
}

export class AlphaDecayDetector extends EventEmitter {
  private config: AlphaDetectionConfig;
  private metrics: AlphaDecayMetrics;
  private alphaHistory: number[] = [];
  private accuracyHistory: number[] = [];
  private lastResetTime: number = 0;
  private readonly maxHistorySize = 1000;

  constructor(config: AlphaDetectionConfig) {
    super();
    this.config = config;
    this.initializeMetrics();
  }

  private initializeMetrics(): void {
    this.metrics = {
      alpha_health: this.config.initial_alpha,
      decay_rate: this.config.decay_constant,
      time_constant: Date.now(),
      half_life: Math.log(2) / this.config.decay_constant,
      signal_strength: 1.0,
      prediction_accuracy: 1.0,
      regime_stability: 1.0
    };
  }

  public updateMetrics(
    prediction_accuracy: number,
    current_signal_strength: number,
    regime_stability: number,
    actual_outcome: boolean
  ): AlphaDecayMetrics {
    const time_elapsed = (Date.now() - this.metrics.time_constant) / (1000 * 60 * 60); // Convert to days
    
    // Calculate alpha health based on recent performance
    const accuracy_factor = Math.max(0.1, prediction_accuracy);
    const stability_factor = Math.max(0.1, Math.min(1.0, regime_stability));
    const performance_factor = actual_outcome ? 1.0 : 0.0;
    
    const new_alpha_health = (
      this.metrics.alpha_health * 0.7 + // Decay factor
      accuracy_factor * 0.2 + // Accuracy bonus
      stability_factor * 0.1 + // Stability bonus
      performance_factor * 0.0 // Performance bonus
    );
    
    // Apply decay based on mode
    let decayed_alpha = this.metrics.alpha_health;
    switch (this.config.decay_mode) {
      case 'linear':
        decayed_alpha = Math.max(
          this.config.min_alpha_health,
          this.metrics.alpha_health - (this.config.decay_constant * time_elapsed)
        );
        break;
        
      case 'exponential':
        decayed_alpha = Math.max(
          this.config.min_alpha_health,
          this.metrics.alpha_health * Math.exp(-this.config.decay_constant * time_elapsed)
        );
        break;
        
      case 'adaptive':
        // Adaptive decay based on performance
        const performance_adjustment = actual_outcome ? 0.05 : -0.1;
        const adjusted_decay_rate = this.config.decay_constant * (1 + performance_adjustment);
        decayed_alpha = Math.max(
          this.config.min_alpha_health,
          this.metrics.alpha_health * Math.exp(-adjusted_decay_rate * time_elapsed)
        );
        break;
        
      default:
        decayed_alpha = this.metrics.alpha_health;
    }

    // Update signal strength based on alpha health
    const new_signal_strength = Math.max(0.1, new_alpha_health * current_signal_strength);
    
    // Calculate new half-life
    const new_half_life = new_alpha_health < 0.5 ? 
      Math.log(2) / (2 * this.config.decay_constant) :
      this.metrics.half_life;

    this.metrics = {
      alpha_health: new_alpha_health,
      decay_rate: this.config.decay_constant,
      time_constant: this.metrics.time_constant,
      half_life: new_half_life,
      signal_strength: new_signal_strength,
      prediction_accuracy: prediction_accuracy,
      regime_stability
    };

    this.alphaHistory.push(new_alpha_health);
    this.accuracyHistory.push(prediction_accuracy);
    
    // Trim history
    if (this.alphaHistory.length > this.maxHistorySize) {
      this.alphaHistory = this.alphaHistory.slice(-this.maxHistorySize);
      this.accuracyHistory = this.accuracyHistory.slice(-this.maxHistorySize);
    }

    // Check for reset conditions
    if (this.shouldResetAlpha()) {
      this.resetAlpha();
    }

    this.emit('alphaDecayUpdate', this.metrics);
    return this.metrics;
  }

  private shouldResetAlpha(): boolean {
    const time_since_reset = (Date.now() - this.lastResetTime) / (1000 * 60); // Days since last reset
    
    const avg_accuracy = this.accuracyHistory.slice(-50).reduce((sum, acc) => sum + acc, 0) / this.accuracyHistory.length;
    const recent_performance = this.accuracyHistory.slice(-10).reduce((sum, acc) => sum + acc, 0) / this.accuracyHistory.length;
    
    return (
      this.metrics.alpha_health < this.config.reset_threshold ||
      avg_accuracy < this.config.accuracy_threshold ||
      time_since_reset < this.config.reset_cooldown ||
      recent_performance < 0.5 // Poor recent performance
    );
  }

  private resetAlpha(): void {
    console.log('[alpha-decay] Resetting alpha to initial value');
    this.metrics.alpha_health = this.config.initial_alpha;
    this.metrics.signal_strength = 1.0;
    this.metrics.prediction_accuracy = 1.0;
    this.metrics.regime_stability = 1.0;
    this.lastResetTime = Date.now();
    
    this.alphaHistory = [this.config.initial_alpha];
    this.accuracyHistory = [1.0];
    
    this.emit('alphaReset', this.metrics);
  }

  public getMetrics(): AlphaDecayMetrics {
    return { ...this.metrics };
  }

  public getAlphaHistory(): number[] {
    return [...this.alphaHistory];
  }

  public getAccuracyHistory(): number[] {
    return [...this.accuracyHistory];
  }

  public shouldDisableTrading(): boolean {
    // Disable trading if alpha health is too low
    return this.metrics.alpha_health < this.config.min_alpha_health;
  }

  public getDecayRecommendation(): {
    action: 'continue' | 'reset' | 'reduce_exposure' | 'investigate',
    reason: string,
    urgency: 'low' | 'medium' | 'high' | 'critical'
  } {
    const { alpha_health, prediction_accuracy, regime_stability } = this.metrics;
    
    // Determine recommendation based on multiple factors
    if (alpha_health < 0.3) {
      return {
        action: 'reset',
        reason: 'Critical alpha decay detected - strategy performance severely degraded',
        urgency: 'critical'
      };
    }
    
    if (prediction_accuracy < 0.6) {
      return {
        action: 'investigate',
        reason: 'Low prediction accuracy - model may need retraining',
        urgency: 'high'
      };
    }
    
    if (regime_stability < 0.5) {
      return {
        action: 'reduce_exposure',
        reason: 'Unstable market regime - reducing position sizes',
        urgency: 'medium'
      };
    }
    
    if (alpha_health < 0.6) {
      return {
        action: 'reduce_exposure',
        reason: 'Moderate alpha decay - consider strategy adjustment',
        urgency: 'medium'
      };
    }
    
    return {
      action: 'continue',
      reason: 'Alpha health within acceptable range',
      urgency: 'low'
    };
  }

  public updateConfig(updates: Partial<AlphaDetectionConfig>): void {
    this.config = { ...this.config, ...updates };
    this.emit('configUpdated', this.config);
  }

  public forceDecay(decay_factor: number): void {
    console.log(`[alpha-decay] Forcing alpha decay by factor: ${decay_factor}`);
    const forced_alpha = Math.max(0.1, this.metrics.alpha_health * (1 - decay_factor));
    
    this.metrics = {
      ...this.metrics,
      alpha_health: forced_alpha,
      signal_strength: forced_alpha
    };
    
    this.emit('alphaDecayUpdate', this.metrics);
  }
}
