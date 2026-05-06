import { NextRequest, NextResponse } from 'next/server';

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface SignalData {
  verdict: 'YES' | 'NO' | 'SKIP';
  confidence: number;
  signals: {
    rsi: number;
    ema_cross: number;
    macd: number;
    bb: number;
    momentum: number;
    volume: number;
    velocity: number;
    atr: number;
    body_bias: number;
    vwap_dist: number;
  };
  regime: 'TRENDING_UP' | 'TRENDING_DOWN' | 'MEAN_REVERTING' | 'VOLATILE';
}

// RSI calculation
function calculateRSI(candles: Candle[], period: number = 14): number {
  if (candles.length < period + 1) return 50;
  
  let gains = 0;
  let losses = 0;
  
  for (let i = candles.length - period; i < candles.length; i++) {
    const change = candles[i].close - candles[i - 1].close;
    if (change > 0) {
      gains += change;
    } else {
      losses -= change;
    }
  }
  
  const avgGain = gains / period;
  const avgLoss = losses / period;
  const rs = avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
}

// EMA calculation
function calculateEMA(candles: Candle[], period: number): number {
  if (candles.length === 0) return 0;
  
  const multiplier = 2 / (period + 1);
  let ema = candles[0].close;
  
  for (let i = 1; i < candles.length; i++) {
    ema = (candles[i].close * multiplier) + (ema * (1 - multiplier));
  }
  
  return ema;
}

// MACD calculation
function calculateMACD(candles: Candle[]): number {
  if (candles.length < 26) return 0;
  
  const ema12 = calculateEMA(candles.slice(-12), 12);
  const ema26 = calculateEMA(candles.slice(-26), 26);
  const macdLine = ema12 - ema26;
  
  // Calculate signal line (9-period EMA of MACD)
  const recentCandles = candles.slice(-9);
  let signalEMA = macdLine;
  const multiplier = 2 / (9 + 1);
  
  for (let i = 1; i < recentCandles.length; i++) {
    const currentMACD = calculateEMA(recentCandles.slice(0, i + 1), 12) - 
                       calculateEMA(recentCandles.slice(0, i + 1), 26);
    signalEMA = (currentMACD * multiplier) + (signalEMA * (1 - multiplier));
  }
  
  return macdLine - signalEMA;
}

// Bollinger Bands
function calculateBollingerBands(candles: Candle[], period: number = 20, stdDev: number = 2): number {
  if (candles.length < period) return 0;
  
  const recent = candles.slice(-period);
  const closes = recent.map(c => c.close);
  const mean = closes.reduce((a, b) => a + b, 0) / period;
  
  const variance = closes.reduce((sum, close) => sum + Math.pow(close - mean, 2), 0) / period;
  const standardDeviation = Math.sqrt(variance);
  
  const upperBand = mean + (standardDeviation * stdDev);
  const lowerBand = mean - (standardDeviation * stdDev);
  const currentPrice = candles[candles.length - 1].close;
  
  // Return position within bands (0 = lower band, 1 = upper band)
  return (currentPrice - lowerBand) / (upperBand - lowerBand);
}

// Price momentum
function calculateMomentum(candles: Candle[]): number {
  if (candles.length < 5) return 0;
  
  const current = candles[candles.length - 1].close;
  const prior = candles[candles.length - 5].close;
  
  return (current - prior) / prior;
}

// Volume trend
function calculateVolumeTrend(candles: Candle[]): number {
  if (candles.length < 10) return 0;
  
  const recent3 = candles.slice(-3).reduce((sum, c) => sum + c.volume, 0) / 3;
  const prior7 = candles.slice(-10, -3).reduce((sum, c) => sum + c.volume, 0) / 7;
  
  return (recent3 - prior7) / prior7;
}

// Price velocity
function calculateVelocity(candles: Candle[]): number {
  if (candles.length < 3) return 0;
  
  const changes = [];
  for (let i = candles.length - 3; i < candles.length; i++) {
    changes.push((candles[i].close - candles[i - 1].close) / candles[i - 1].close);
  }
  
  return changes.reduce((a, b) => a + b, 0) / changes.length;
}

// ATR (Average True Range)
function calculateATR(candles: Candle[], period: number = 14): number {
  if (candles.length < period + 1) return 0;
  
  let trueRanges = [];
  
  for (let i = candles.length - period; i < candles.length; i++) {
    const high = candles[i].high;
    const low = candles[i].low;
    const prevClose = candles[i - 1].close;
    
    const tr1 = high - low;
    const tr2 = Math.abs(high - prevClose);
    const tr3 = Math.abs(low - prevClose);
    
    trueRanges.push(Math.max(tr1, tr2, tr3));
  }
  
  const atr = trueRanges.reduce((a, b) => a + b, 0) / period;
  const currentPrice = candles[candles.length - 1].close;
  
  return atr / currentPrice; // Normalized
}

// Candle body bias
function calculateBodyBias(candles: Candle[]): number {
  if (candles.length < 5) return 0;
  
  let bullishCount = 0;
  const recent5 = candles.slice(-5);
  
  for (const candle of recent5) {
    if (candle.close > candle.open) {
      bullishCount++;
    }
  }
  
  return bullishCount / 5; // 0 = all bearish, 1 = all bullish
}

// VWAP distance
function calculateVWAPDistance(candles: Candle[]): number {
  if (candles.length < 4) return 0; // Need 4 candles for 1 hour (4 * 15min)
  
  const last4 = candles.slice(-4);
  let totalVolume = 0;
  let totalPriceVolume = 0;
  
  for (const candle of last4) {
    const typicalPrice = (candle.high + candle.low + candle.close) / 3;
    totalPriceVolume += typicalPrice * candle.volume;
    totalVolume += candle.volume;
  }
  
  const vwap = totalPriceVolume / totalVolume;
  const currentPrice = candles[candles.length - 1].close;
  
  return (currentPrice - vwap) / vwap;
}

// Determine regime
function determineRegime(signals: SignalData['signals']): SignalData['regime'] {
  let score = 0;
  
  // Trend indicators
  if (signals.ema_cross > 0.6) score += 2;
  if (signals.momentum > 0.02) score += 2;
  if (signals.macd > 0) score += 1;
  
  // Volatility indicators
  if (signals.atr > 0.02) score += 1;
  if (signals.bb > 0.8 || signals.bb < 0.2) score += 1;
  
  // Volume confirmation
  if (signals.volume > 0.3) score += 1;
  
  if (score >= 5) return 'TRENDING_UP';
  if (score <= -3) return 'TRENDING_DOWN';
  if (signals.atr > 0.025) return 'VOLATILE';
  return 'MEAN_REVERTING';
}

export async function GET() {
  try {
    // Fetch candle data
    const candlesResponse = await fetch(`${process.env.VERCEL_URL || 'http://localhost:3000'}/api/candles`);
    
    if (!candlesResponse.ok) {
      throw new Error(`Candles API error: ${candlesResponse.status}`);
    }
    
    const candles: Candle[] = await candlesResponse.json();
    
    if (candles.length < 26) {
      throw new Error('Insufficient candle data for signal calculation');
    }
    
    // Calculate all signals
    const signals: SignalData['signals'] = {
      rsi: calculateRSI(candles) / 100, // Normalize to 0-1
      ema_cross: calculateEMA(candles.slice(-9), 9) > calculateEMA(candles.slice(-21), 21) ? 0.7 : 0.3,
      macd: calculateMACD(candles) > 0 ? 0.6 : 0.4,
      bb: calculateBollingerBands(candles),
      momentum: Math.max(0, Math.min(1, (calculateMomentum(candles) + 0.05) / 0.1)), // Normalize
      volume: Math.max(0, Math.min(1, (calculateVolumeTrend(candles) + 1) / 2)), // Normalize
      velocity: Math.max(0, Math.min(1, (calculateVelocity(candles) + 0.02) / 0.04)), // Normalize
      atr: Math.min(1, calculateATR(candles) * 50), // Normalize
      body_bias: calculateBodyBias(candles),
      vwap_dist: Math.max(0, Math.min(1, (calculateVWAPDistance(candles) + 0.02) / 0.04)), // Normalize
    };
    
    // Bayesian ensemble - simple weighted average
    const weights = {
      rsi: 0.15,
      ema_cross: 0.15,
      macd: 0.10,
      bb: 0.10,
      momentum: 0.15,
      volume: 0.10,
      velocity: 0.10,
      atr: 0.05,
      body_bias: 0.05,
      vwap_dist: 0.05,
    };
    
    const ensemble = Object.entries(signals).reduce((sum, [key, value]) => {
      return sum + value * weights[key as keyof typeof weights];
    }, 0);
    
    // Determine verdict
    let verdict: SignalData['verdict'];
    if (ensemble > 0.6) {
      verdict = 'YES';
    } else if (ensemble < 0.4) {
      verdict = 'NO';
    } else {
      verdict = 'SKIP';
    }
    
    const confidence = Math.abs(ensemble - 0.5) * 2; // Distance from neutral
    
    const result: SignalData = {
      verdict,
      confidence,
      signals,
      regime: determineRegime(signals),
    };
    
    return NextResponse.json(result);
  } catch (error) {
    console.error('Signals API error:', error);
    return NextResponse.json(
      { error: 'Failed to calculate signals' },
      { status: 500 }
    );
  }
}
