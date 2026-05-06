import { EventEmitter } from 'events';
import { BayesianInferenceEngine, MarketFeature, PredictionEvent } from '../core/src/bayesian-inference';
import { FeatureStore, MarketState, EventSignal } from '../core/src/feature-store';
import { PortfolioRiskEngine, Position, RiskMetrics } from '../core/src/portfolio-risk';
import { SmartExecutionRouter, ExecutionRequest, ExecutionResult } from '../execution/src/kalshi-router';
import { BinanceDataFeed } from '../data/src/binance-feed';
import { BacktestEngine, BacktestConfig, BacktestResult } from '../core/src/backtest-engine';
import { AlphaDecayDetector, AlphaDetectionConfig } from '../core/src/alpha-decay';

export interface SystemConfig {
  kalshi: {
    apiKeyId: string;
    privateKey: string;
  };
  binance: {
    wsUrl: string;
    apiUrl: string;
  };
  risk: {
    maxPositionSize: number;
    maxTotalExposure: number;
    maxDrawdownLimit: number;
  };
  alphaDecay: AlphaDetectionConfig;
  backtest: BacktestConfig;
}

export interface SystemState {
  isOnline: boolean;
  currentRegime: string;
  activePositions: Position[];
  riskMetrics: RiskMetrics;
  alphaHealth: number;
  lastSignal: EventSignal | null;
  systemLatency: number;
  uptime: number;
  signalAccuracy: number;
}

export class AlphaEngineSystem extends EventEmitter {
  private config: SystemConfig;
  private featureStore: FeatureStore;
  private bayesianEngine: BayesianInferenceEngine;
  private riskEngine: PortfolioRiskEngine;
  private executionRouter: SmartExecutionRouter;
  private binanceFeed: BinanceDataFeed;
  private backtestEngine: BacktestEngine;
  private alphaDecayDetector: AlphaDecayDetector;
  
  private state: SystemState;
  private startTime: number;
  private signalHistory: EventSignal[] = [];
  private executionHistory: ExecutionResult[] = [];

  constructor(config: SystemConfig) {
    super();
    this.config = config;
    this.startTime = Date.now();
    
    this.initializeComponents();
    this.initializeState();
    this.setupEventHandlers();
  }

  private initializeComponents(): void {
    // Initialize all system components
    this.featureStore = new FeatureStore();
    this.bayesianEngine = new BayesianInferenceEngine();
    this.riskEngine = new PortfolioRiskEngine();
    this.executionRouter = new SmartExecutionRouter(this.config.kalshi);
    this.binanceFeed = new BinanceDataFeed(this.featureStore);
    this.backtestEngine = new BacktestEngine(this.config.backtest);
    this.alphaDecayDetector = new AlphaDecayDetector(this.config.alphaDecay);
  }

  private initializeState(): void {
    this.state = {
      isOnline: false,
      currentRegime: 'TRENDING_UP',
      activePositions: [],
      riskMetrics: this.riskEngine.getRiskMetrics(),
      alphaHealth: this.config.alphaDecay.initial_alpha,
      lastSignal: null,
      systemLatency: 0,
      uptime: 0,
      signalAccuracy: 1.0
    };
  }

  private setupEventHandlers(): void {
    // Feature store events
    this.featureStore.on('featureUpdate', (features) => {
      this.handleFeatureUpdate(features);
    });

    this.featureStore.on('eventSignal', (signal) => {
      this.handleEventSignal(signal);
    });

    // Bayesian inference events
    this.bayesianEngine.on('regimeUpdate', (regime) => {
      this.handleRegimeUpdate(regime);
    });

    // Risk engine events
    this.riskEngine.on('positionAdded', (position) => {
      this.handlePositionUpdate('added', position);
    });

    this.riskEngine.on('positionUpdated', (position) => {
      this.handlePositionUpdate('updated', position);
    });

    this.riskEngine.on('positionClosed', (position) => {
      this.handlePositionUpdate('closed', position);
    });

    this.riskEngine.on('riskUpdate', (metrics) => {
      this.handleRiskUpdate(metrics);
    });

    // Execution router events
    this.executionRouter.on('executionSubmitted', (result) => {
      this.handleExecutionUpdate('submitted', result);
    });

    this.executionRouter.on('executionFilled', (result) => {
      this.handleExecutionUpdate('filled', result);
    });

    this.executionRouter.on('executionFailed', (result) => {
      this.handleExecutionUpdate('failed', result);
    });

    // Alpha decay events
    this.alphaDecayDetector.on('alphaDecayUpdate', (metrics) => {
      this.handleAlphaDecayUpdate(metrics);
    });

    this.alphaDecayDetector.on('alphaReset', () => {
      this.handleAlphaReset();
    });
  }

  public async start(): Promise<void> {
    console.log('[system] Starting BTC Terminal Pro...');
    
    try {
      // Start Binance data feed
      await this.binanceFeed.connect();
      
      // Update system state
      this.state.isOnline = true;
      this.state.uptime = 0;
      
      this.emit('systemStarted', this.state);
      console.log('[system] System started successfully');
      
    } catch (error) {
      console.error('[system] Failed to start system:', error);
      this.state.isOnline = false;
      this.emit('systemError', error);
    }
  }

  public async stop(): Promise<void> {
    console.log('[system] Stopping BTC Terminal Pro...');
    
    try {
      // Disconnect data feeds
      this.binanceFeed.disconnect();
      
      // Update system state
      this.state.isOnline = false;
      
      this.emit('systemStopped', this.state);
      console.log('[system] System stopped successfully');
      
    } catch (error) {
      console.error('[system] Error stopping system:', error);
    }
  }

  private handleFeatureUpdate(features: MarketFeature): void {
    // Update Bayesian inference with new features
    this.bayesianEngine.updateRegime(features);
    
    // Calculate system latency
    this.state.systemLatency = Date.now() - features.timestamp;
  }

  private handleEventSignal(signal: EventSignal): void {
    // Store signal and update state
    this.signalHistory.push(signal);
    this.state.lastSignal = signal;
    
    // Update alpha decay detector
    this.alphaDecayDetector.updateMetrics(
      signal.confidence,
      signal.features.momentum,
      1.0, // Simplified regime stability
      true // Assume positive outcome for now
    );
    
    // Check if signal should be executed
    if (this.shouldExecuteSignal(signal)) {
      this.executeSignal(signal);
    }
    
    this.emit('signalProcessed', signal);
  }

  private handleRegimeUpdate(regime: any): void {
    this.state.currentRegime = regime.type;
    this.emit('regimeChanged', regime);
  }

  private handlePositionUpdate(type: 'added' | 'updated' | 'closed', position: Position): void {
    // Update active positions
    this.state.activePositions = this.riskEngine.getPositions();
    
    // Update risk metrics
    this.state.riskMetrics = this.riskEngine.getRiskMetrics();
    
    this.emit('positionUpdate', { type, position });
  }

  private handleRiskUpdate(metrics: RiskMetrics): void {
    this.state.riskMetrics = metrics;
    
    // Check if risk limits are breached
    if (this.riskEngine.isInRiskLimitBreach()) {
      this.emit('riskLimitBreach', metrics);
    }
  }

  private handleExecutionUpdate(type: 'submitted' | 'filled' | 'failed', result: ExecutionResult): void {
    this.executionHistory.push(result);
    
    // Update risk engine with execution results
    if (type === 'filled') {
      const position = this.riskEngine.getPosition(result.id);
      if (position) {
        this.riskEngine.closePosition(result.id);
      }
    }
    
    this.emit('executionUpdate', { type, result });
  }

  private handleAlphaDecayUpdate(metrics: any): void {
    this.state.alphaHealth = metrics.alpha_health;
    
    // Check if trading should be disabled
    if (this.alphaDecayDetector.shouldDisableTrading()) {
      this.emit('tradingDisabled', metrics);
    }
    
    // Get decay recommendations
    const recommendation = this.alphaDecayDetector.getDecayRecommendation();
    this.emit('alphaDecayRecommendation', recommendation);
  }

  private handleAlphaReset(): void {
    this.state.alphaHealth = this.config.alphaDecay.initial_alpha;
    this.emit('alphaReset', this.state.alphaHealth);
  }

  private shouldExecuteSignal(signal: EventSignal): boolean {
    // Check multiple conditions before executing
    const { confidence, regime_adjusted_probability } = signal;
    
    // Confidence threshold
    if (confidence < 0.6) {
      return false;
    }
    
    // Risk limits
    if (this.riskEngine.shouldBlockTrades()) {
      return false;
    }
    
    // Alpha health
    if (this.state.alphaHealth < 0.4) {
      return false;
    }
    
    // Regime restrictions
    if (signal.features.momentum === 0 && this.state.currentRegime === 'EXPIRY_RISK') {
      return false;
    }
    
    return true;
  }

  private async executeSignal(signal: EventSignal): Promise<void> {
    try {
      const executionRequest: ExecutionRequest = {
        id: `exec_${Date.now()}`,
        opportunityId: signal.id,
        size: this.riskEngine.calculatePositionSize(
          signal.confidence,
          this.state.currentRegime,
          signal.features.volatility,
          this.state.alphaHealth
        ),
        mode: 'live',
        strategy: 'bayesian',
        confidence: signal.confidence,
        regime: this.state.currentRegime,
        timestamp: Date.now()
      };

      const result = await this.executionRouter.executeOrder(executionRequest);
      
      // Add position to risk engine
      if (result.status === 'submitted') {
        this.riskEngine.addPosition({
          asset: 'BTC',
          size: executionRequest.size,
          entry_price: signal.features.momentum, // Simplified
          current_price: signal.features.momentum,
          unrealized_pnl: 0,
          realized_pnl: 0,
          side: 'long',
          strategy: executionRequest.strategy,
          confidence: executionRequest.confidence,
          regime: executionRequest.regime
        });
      }
      
    } catch (error) {
      console.error('[system] Error executing signal:', error);
      this.emit('executionError', error);
    }
  }

  public async runBacktest(
    priceData: Array<{ timestamp: number; price: number }>,
    signalData: Array<{ timestamp: number; signal: any; confidence: number; regime: string }>
  ): Promise<BacktestResult> {
    console.log('[system] Running comprehensive backtest...');
    
    return await this.backtestEngine.runBacktest(priceData, signalData);
  }

  public getState(): SystemState {
    return { ...this.state };
  }

  public getSignalHistory(limit?: number): EventSignal[] {
    return limit ? this.signalHistory.slice(-limit) : [...this.signalHistory];
  }

  public getExecutionHistory(limit?: number): ExecutionResult[] {
    return limit ? this.executionHistory.slice(-limit) : [...this.executionHistory];
  }

  public getSystemMetrics(): {
    uptime: number;
    latency: number;
    signalAccuracy: number;
    alphaHealth: number;
    riskScore: number;
  } {
    return {
      uptime: this.state.uptime,
      latency: this.state.systemLatency,
      signalAccuracy: this.state.signalAccuracy,
      alphaHealth: this.state.alphaHealth,
      riskScore: this.calculateSystemRiskScore()
    };
  }

  private calculateSystemRiskScore(): number {
    const { riskMetrics, alphaHealth } = this.state;
    
    let riskScore = 0;
    
    // Drawdown risk (0-40 points)
    const drawdownRatio = riskMetrics.current_drawdown / riskMetrics.max_drawdown;
    riskScore += drawdownRatio * 40;
    
    // Exposure risk (0-30 points)
    const exposureRatio = riskMetrics.total_exposure / this.config.risk.maxTotalExposure;
    riskScore += exposureRatio * 30;
    
    // Alpha health risk (0-30 points)
    riskScore += (1 - alphaHealth) * 30;
    
    return Math.min(100, riskScore);
  }

  public updateConfig(updates: Partial<SystemConfig>): void {
    this.config = { ...this.config, ...updates };
    
    // Update component configs
    if (updates.risk) {
      this.riskEngine.updateConstraints(updates.risk);
    }
    
    if (updates.alphaDecay) {
      this.alphaDecayDetector.updateConfig(updates.alphaDecay);
    }
    
    if (updates.backtest) {
      this.backtestEngine.updateConfig(updates.backtest);
    }
    
    this.emit('configUpdated', this.config);
  }

  public getConfig(): SystemConfig {
    return { ...this.config };
  }
}
