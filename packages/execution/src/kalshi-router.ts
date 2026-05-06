import { EventEmitter } from 'events';
import crypto from 'crypto';

export interface KalshiCredentials {
  apiKeyId: string;
  privateKey: string;
}

export interface KalshiOrderRequest {
  ticker: string;
  side: 'buy' | 'sell';
  count: number;
  price?: number;
  type?: 'market' | 'limit';
  expiration?: string;
  client_order_id?: string;
}

export interface KalshiOrderResponse {
  order_id: string;
  client_order_id: string;
  ticker: string;
  side: 'buy' | 'sell';
  order_type: 'market' | 'limit';
  count: number;
  price?: number;
  expiration: string;
  status: 'pending' | 'open' | 'filled' | 'canceled' | 'expired';
  filled_price?: number;
  filled_count: number;
  created_at: string;
  expires_at: string;
}

export interface ExecutionRequest {
  id: string;
  opportunityId: string;
  size: number;
  mode: 'paper' | 'live';
  strategy: 'bayesian' | 'cross_market' | 'reinforcement';
  confidence: number;
  regime: string;
  timestamp: number;
}

export interface ExecutionResult {
  id: string;
  orderId: string;
  status: 'submitted' | 'filled' | 'rejected' | 'failed';
  price?: number;
  filled?: number;
  remaining?: number;
  fees?: number;
  timestamp: number;
  latency?: number;
}

export class SmartExecutionRouter extends EventEmitter {
  private credentials: KalshiCredentials;
  private pendingOrders: Map<string, ExecutionRequest> = new Map();
  private orderCache: Map<string, KalshiOrderResponse> = new Map();
  private baseUrl: string;
  private readonly maxRetries = 3;
  private readonly requestTimeout = 5000; // 5 seconds

  constructor(credentials: KalshiCredentials) {
    super();
    this.credentials = credentials;
    this.baseUrl = process.env.KALSHI_API_URL || 'https://api.effective.kalshi.com/v1';
  }

  public async executeOrder(request: ExecutionRequest): Promise<ExecutionResult> {
    const startTime = Date.now();
    
    try {
      // Validate request
      this.validateExecutionRequest(request);
      
      // Check if already executed
      const existingExecution = this.pendingOrders.get(request.id);
      if (existingExecution) {
        return {
          id: request.id,
          orderId: '',
          status: 'rejected',
          timestamp: startTime,
          latency: 0
        };
      }

      // Store pending execution
      this.pendingOrders.set(request.id, request);
      this.emit('executionPending', request);

      // Determine optimal execution strategy
      const executionStrategy = this.determineExecutionStrategy(request);
      
      // Execute on Kalshi
      const kalshiResponse = await this.submitKalshiOrder(request, executionStrategy);
      
      const endTime = Date.now();
      const latency = endTime - startTime;
      
      const result: ExecutionResult = {
        id: request.id,
        orderId: kalshiResponse.order_id,
        status: 'submitted',
        price: kalshiResponse.filled_price,
        timestamp: endTime,
        latency
      };

      // Update cache and emit events
      this.orderCache.set(kalshiResponse.order_id, kalshiResponse);
      this.emit('executionSubmitted', result);
      
      // Handle async order status updates
      this.monitorOrderStatus(kalshiResponse.order_id, request);
      
      return result;

    } catch (error) {
      const endTime = Date.now();
      const result: ExecutionResult = {
        id: request.id,
        orderId: '',
        status: 'failed',
        timestamp: endTime,
        latency: endTime - startTime
      };
      
      this.emit('executionFailed', { request, error: error.message });
      return result;
    }
  }

  private validateExecutionRequest(request: ExecutionRequest): void {
    if (!request.opportunityId) {
      throw new Error('Opportunity ID is required');
    }
    if (!request.size || request.size <= 0) {
      throw new Error('Size must be positive');
    }
    if (!request.confidence || request.confidence < 0 || request.confidence > 1) {
      throw new Error('Confidence must be between 0 and 1');
    }
  }

  private determineExecutionStrategy(request: ExecutionRequest): {
    type: 'market' | 'limit';
    price?: number;
    timing: 'immediate' | 'optimal';
  } {
    const { strategy, confidence, regime } = request;
    
    // Strategy-based execution logic
    switch (strategy) {
      case 'bayesian':
        return this.bayesianStrategy(confidence, regime);
        
      case 'cross_market':
        return this.crossMarketStrategy(confidence, regime);
        
      case 'reinforcement':
        return this.reinforcementStrategy(confidence, regime);
        
      default:
        return { type: 'market', timing: 'immediate' };
    }
  }

  private bayesianStrategy(confidence: number, regime: string): {
    type: 'market' | 'limit';
    price?: number;
    timing: 'immediate' | 'optimal';
  } {
    // High confidence = immediate market order
    if (confidence > 0.8) {
      return { type: 'market', timing: 'immediate' };
    }
    
    // Medium confidence = limit order with slight offset
    if (confidence > 0.6) {
      const offset = regime === 'TRENDING_UP' ? 0.002 : regime === 'TRENDING_DOWN' ? -0.002 : 0;
      return { type: 'limit', price: undefined, timing: 'optimal' };
    }
    
    // Low confidence = wait for better price
    return { type: 'limit', timing: 'optimal' };
  }

  private crossMarketStrategy(confidence: number, regime: string): {
    type: 'market' | 'limit';
    price?: number;
    timing: 'immediate' | 'optimal';
  } {
    // Cross-market signals get priority execution
    if (confidence > 0.7) {
      return { type: 'market', timing: 'immediate' };
    }
    
    // Adjust based on regime
    const regimeAdjustment = this.getRegimeTimingAdjustment(regime);
    return { type: 'market', timing: regimeAdjustment };
  }

  private reinforcementStrategy(confidence: number, regime: string): {
    type: 'market' | 'limit';
    price?: number;
    timing: 'immediate' | 'optimal';
  } {
    // RL policy execution (simplified)
    // In reality, this would query the RL model for optimal action
    const policyDecision = this.simulateRLPolicy(confidence, regime);
    
    return {
      type: policyDecision.aggressive ? 'market' : 'limit',
      timing: policyDecision.timing,
      price: policyDecision.price
    };
  }

  private getRegimeTimingAdjustment(regime: string): 'immediate' | 'optimal' {
    switch (regime) {
      case 'TRENDING_UP':
      return 'immediate'; // Trend following = execute now
      case 'TRENDING_DOWN':
        return 'immediate';
      case 'MEAN_REVERTING':
        return 'optimal'; // Mean reversion = wait for better price
      case 'HIGH_VOLATILITY':
        return 'optimal'; // High volatility = wait for clarity
      case 'TRANSITION':
        return 'optimal'; // Transition = wait for direction
      case 'EXPIRY_RISK':
        return 'immediate'; // Expiry risk = execute quickly or not at all
      default:
        return 'optimal';
    }
  }

  private simulateRLPolicy(confidence: number, regime: string): {
    aggressive: boolean;
    timing: 'immediate' | 'optimal';
    price?: number;
  } {
    // Simplified RL policy simulation
    // In production, this would be a trained model
    const regimeAggressiveness = this.getRegimeAggressiveness(regime);
    const combinedAggressiveness = (confidence * 0.7) + (regimeAggressiveness * 0.3);
    
    return {
      aggressive: combinedAggressiveness > 0.65,
      timing: combinedAggressiveness > 0.7 ? 'immediate' : 'optimal',
      price: undefined // Would be calculated by RL model
    };
  }

  private getRegimeAggressiveness(regime: string): number {
    switch (regime) {
      case 'TRENDING_UP': return 0.8;
      case 'TRENDING_DOWN': return 0.8;
      case 'MEAN_REVERTING': return 0.4;
      case 'HIGH_VOLATILITY': return 0.2;
      case 'TRANSITION': return 0.3;
      case 'EXPIRY_RISK': return 0.1;
      default: return 0.5;
    }
  }

  private async submitKalshiOrder(request: ExecutionRequest, strategy: any): Promise<KalshiOrderResponse> {
    const kalshiRequest: KalshiOrderRequest = {
      ticker: this.getKalshiTicker(request.opportunityId),
      side: this.determineSide(request),
      count: Math.floor(request.size),
      type: strategy.type,
      price: strategy.price,
      expiration: this.calculateExpiration(),
      client_order_id: request.id
    };

    const response = await fetch(`${this.baseUrl}/trade/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': this.generateAuthHeader(),
        'User-Agent': 'AlphaEngine/1.0'
      },
      body: JSON.stringify(kalshiRequest)
    });

    if (!response.ok) {
      throw new Error(`Kalshi API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  private determineSide(request: ExecutionRequest): 'buy' | 'sell' {
    // Simplified side determination
    // In production, this would be based on the opportunity analysis
    return Math.random() > 0.5 ? 'buy' : 'sell';
  }

  private getKalshiTicker(opportunityId: string): string {
    // Extract ticker from opportunity ID
    // In production, this would map to actual Kalshi tickers
    const tickers = ['BTC-75000-25JAN24', 'ETH-4000-25JAN24', 'SP500-4500-25JAN24'];
    const index = parseInt(opportunityId.slice(-1)) || 0;
    return tickers[index % tickers.length];
  }

  private calculateExpiration(): string {
    // Calculate 15-minute expiration from now
    const now = new Date();
    const expiration = new Date(now.getTime() + 15 * 60 * 1000); // 15 minutes
    
    // Format for Kalshi API
    return expiration.toISOString().replace('Z', '+00:00');
  }

  private generateAuthHeader(): string {
    // Generate RSA-PSS signature for Kalshi API
    const timestamp = Date.now().toString();
    const message = timestamp;
    
    const sign = crypto.createSign('rsa-sha256');
    sign.update(message);
    const signature = sign.sign(null, this.credentials.privateKey, {
      keyPadding: crypto.constants.RSA_PKCS1_PSS_PADDING,
      saltLength: crypto.constants.RSA_PSS_SALT_LENGTH_DIGEST
    });

    return `KALSHI-API-KEY-ID ${this.credentials.apiKeyId}:${signature.toString('base64')}`;
  }

  private async monitorOrderStatus(orderId: string, originalRequest: ExecutionRequest): Promise<void> {
    // Monitor order status until filled or expired
    const maxWaitTime = 15 * 60 * 1000; // 15 minutes
    const startTime = Date.now();
    
    while (Date.now() - startTime < maxWaitTime) {
      try {
        const response = await fetch(`${this.baseUrl}/trade/orders/${orderId}`, {
          method: 'GET',
          headers: {
            'Authorization': this.generateAuthHeader(),
            'User-Agent': 'AlphaEngine/1.0'
          }
        });

        if (!response.ok) {
          throw new Error(`Status check failed: ${response.status}`);
        }

        const orderStatus: KalshiOrderResponse = await response.json();
        
        // Update cache
        this.orderCache.set(orderId, orderStatus);
        
        if (orderStatus.status === 'filled') {
          const result: ExecutionResult = {
            id: originalRequest.id,
            orderId: orderId,
            status: 'filled',
            price: orderStatus.filled_price,
            filled: orderStatus.filled_count,
            timestamp: Date.now()
          };
          
          this.emit('executionFilled', result);
          this.pendingOrders.delete(originalRequest.id);
          return;
        }
        
        if (orderStatus.status === 'canceled' || orderStatus.status === 'expired') {
          const result: ExecutionResult = {
            id: originalRequest.id,
            orderId: orderId,
            status: orderStatus.status,
            timestamp: Date.now()
          };
          
          this.emit('executionFailed', result);
          this.pendingOrders.delete(originalRequest.id);
          return;
        }
        
        // Wait before next check
        await new Promise(resolve => setTimeout(resolve, 2000));
        
      } catch (error) {
        console.error(`[execution] Order status monitoring error: ${error.message}`);
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }
    
    // Timeout - mark as failed
    const result: ExecutionResult = {
      id: originalRequest.id,
      orderId: orderId,
      status: 'failed',
      timestamp: Date.now()
    };
    
    this.emit('executionFailed', result);
    this.pendingOrders.delete(originalRequest.id);
  }

  public getPendingOrders(): ExecutionRequest[] {
    return Array.from(this.pendingOrders.values());
  }

  public getOrderStatus(orderId: string): KalshiOrderResponse | undefined {
    return this.orderCache.get(orderId);
  }

  public async cancelOrder(orderId: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/trade/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': this.generateAuthHeader(),
          'User-Agent': 'AlphaEngine/1.0'
        }
      });

      if (!response.ok) {
        throw new Error(`Cancel failed: ${response.status}`);
      }

      const result = await response.json();
      
      if (result.success) {
        this.orderCache.delete(orderId);
        this.emit('orderCancelled', { orderId, result });
        return true;
      }
      
      return false;
      
    } catch (error) {
      console.error(`[execution] Cancel order error: ${error.message}`);
      return false;
    }
  }
}
