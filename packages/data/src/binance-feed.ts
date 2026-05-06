import WebSocket from 'ws';
import { FeatureStore, MarketState, EventSignal } from '../core/src/feature-store';

export interface BinanceTicker {
  symbol: string;
  price: number;
  priceChange: number;
  priceChangePercent: number;
  volume: number;
  quoteVolume: number;
  openTime: number;
  closeTime: number;
  count: number;
}

export interface BinanceKline {
  symbol: string;
  interval: string;
  startTime: number;
  endTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  isClosed: boolean;
}

export class BinanceDataFeed extends WebSocket {
  private featureStore: FeatureStore;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000; // Start with 1 second
  private readonly maxReconnectDelay = 30000; // Max 30 seconds
  
  constructor(featureStore: FeatureStore) {
    super();
    this.featureStore = featureStore;
  }

  public async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const wsUrl = process.env.BINANCE_WS_URL || 'wss://stream.binance.com:9443/ws/btcusdt@kline_1m';
        super.connect(wsUrl);
        
        this.on('open', () => {
          console.log('[binance] Connected to Binance WebSocket');
          this.reconnectAttempts = 0;
          this.reconnectDelay = 1000;
          resolve();
        });

        this.on('message', (data: WebSocket.Data) => {
          try {
            const message = JSON.parse(data.toString());
            this.handleMessage(message);
          } catch (error) {
            console.error('[binance] Error parsing message:', error);
          }
        });

        this.on('error', (error) => {
          console.error('[binance] WebSocket error:', error);
          reject(error);
        });

        this.on('close', (code, reason) => {
          console.log(`[binance] WebSocket closed: ${code} - ${reason}`);
          this.handleReconnect();
        });

      } catch (error) {
        reject(error);
      }
    });
  }

  private handleMessage(message: any): void {
    if (message.stream && message.data) {
      const kline: BinanceKline = message.data;
      
      // Convert Binance kline to market state
      const marketState: MarketState = {
        price: kline.close,
        volume: kline.volume,
        bid: kline.close * 0.999, // Approximate bid
        ask: kline.close * 1.001, // Approximate ask
        timestamp: kline.closeTime,
        spread: kline.close * 0.002, // 0.2% spread
        mid_price: kline.close
      };

      // Update feature store with new market data
      this.featureStore.updateMarketState(marketState);
      
      // Generate cross-market signal
      this.generateCrossMarketSignal(marketState, kline);
    }
  }

  private generateCrossMarketSignal(marketState: MarketState, kline: BinanceKline): void {
    const latestFeatures = this.featureStore.getLatestFeatures();
    
    if (!latestFeatures) return;

    // Cross-market signal logic
    const btcMomentum = latestFeatures.features.momentum;
    const btcVolatility = latestFeatures.features.volatility;
    const btcEntropy = latestFeatures.features.entropy;
    
    // Signal strength based on multiple factors
    let signalStrength = 0;
    let signalReason = '';
    
    // Momentum confirmation (strong signal)
    if (Math.abs(btcMomentum) > 0.8) {
      signalStrength += 0.4;
      signalReason += 'Strong momentum; ';
    }
    
    // Volume confirmation (moderate signal)
    if (kline.volume > 1000000) {
      signalStrength += 0.3;
      signalReason += 'High volume; ';
    }
    
    // Volatility expansion (weak signal, but important)
    if (btcVolatility > 0.03) {
      signalStrength += 0.2;
      signalReason += 'Volatility expansion; ';
    }
    
    // Entropy spike (contrarian signal)
    if (btcEntropy > 0.7) {
      signalStrength += 0.1;
      signalReason += 'High entropy (contrarian); ';
    }
    
    // Generate event signal if strong enough
    if (signalStrength >= 0.5) {
      const eventSignal: EventSignal = {
        id: `binance_${Date.now()}`,
        asset: 'BTC',
        market: 'UP_DOWN_15M',
        probability_up: Math.max(0.5, Math.min(0.8, 0.5 + signalStrength * 0.3)),
        probability_down: 1 - (Math.max(0.5, Math.min(0.8, 0.5 + signalStrength * 0.3))),
        confidence: Math.min(0.9, 0.6 + signalStrength * 0.3),
        regime_adjusted_probability: Math.max(0.5, Math.min(0.8, 0.5 + signalStrength * 0.3)),
        time_decay_factor: 1.0,
        features: {
          timestamp: Date.now(),
          momentum: btcMomentum,
          volatility: btcVolatility,
          entropy: btcEntropy,
          liquidity_pressure: 0,
          acceleration: 0,
          vwap_deviation: 0,
          price_change: (kline.close - kline.open) / kline.open,
          volume_ratio: kline.volume / 1000000, // Normalize against 1M base volume
        },
        timestamp: Date.now()
      };
      
      this.featureStore.addEventSignal(eventSignal);
      console.log(`[binance] Generated cross-market signal: ${signalReason}Strength: ${signalStrength.toFixed(2)}`);
    }
  }

  public async getHistoricalData(symbol: string = 'BTCUSDT', interval: string = '1m', limit: number = 1000): Promise<BinanceKline[]> {
    return new Promise((resolve, reject) => {
      const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
      
      fetch(url)
        .then(response => response.json())
        .then(data => {
          const klines: BinanceKline[] = data.map((k: any[]) => ({
            symbol: k[0],
            interval: k[1],
            startTime: k[0],
            endTime: k[6],
            open: parseFloat(k[1]),
            high: parseFloat(k[2]),
            low: parseFloat(k[3]),
            close: parseFloat(k[4]),
            volume: parseFloat(k[5]),
            isClosed: true
          })));
          resolve(klines);
        })
        .catch(error => reject(error));
    });
  }

  public isConnected(): boolean {
    return this.readyState === WebSocket.OPEN;
  }

  private handleReconnect(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      
      console.log(`[binance] Reconnection attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
      
      setTimeout(() => {
        this.connect().catch(error => {
          console.error('[binance] Reconnection failed:', error);
          if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.error('[binance] Max reconnection attempts reached');
          }
        });
      }, this.reconnectDelay);
      
      // Exponential backoff
      this.reconnectDelay = Math.min(this.reconnectDelay * 2, this.maxReconnectDelay);
    } else {
      console.error('[binance] Max reconnection attempts reached, giving up');
    }
  }

  public disconnect(): void {
    this.removeAllListeners();
    if (this.readyState === WebSocket.OPEN) {
      this.close();
    }
  }
}
