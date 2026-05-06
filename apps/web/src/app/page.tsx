'use client';

import React, { useState, useEffect } from 'react';

interface PriceData {
  price: number;
  bid: number;
  ask: number;
  spread: number;
  volume24h: number;
  timestamp: number;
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

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export default function BloombergsTerminal() {
  const [priceData, setPriceData] = useState<PriceData | null>(null);
  const [signalData, setSignalData] = useState<SignalData | null>(null);
  const [selectedSignal, setSelectedSignal] = useState<string | null>(null);
  const [events, setEvents] = useState<Array<{ timestamp: string; type: string; message: string }>>([]);

  // Fetch price data every 5 seconds
  useEffect(() => {
    const fetchPrice = async () => {
      try {
        const response = await fetch('/api/price');
        const data = await response.json();
        setPriceData(data);
      } catch (error) {
        console.error('Failed to fetch price:', error);
      }
    };

    fetchPrice();
    const interval = setInterval(fetchPrice, 5000);
    return () => clearInterval(interval);
  }, []);

  // Fetch signals every 15 seconds
  useEffect(() => {
    const fetchSignals = async () => {
      try {
        const response = await fetch('/api/signals');
        const data = await response.json();
        setSignalData(data);
        
        // Add event to feed
        const now = new Date();
        const timestamp = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
        setEvents(prev => [
          { timestamp, type: 'signal', message: `Signal generated (${data.verdict} ${data.confidence.toFixed(2)})` },
          { timestamp, type: 'regime', message: `Regime confirmed: ${data.regime}` },
          ...prev.slice(0, 20)
        ]);
      } catch (error) {
        console.error('Failed to fetch signals:', error);
      }
    };

    fetchSignals();
    const interval = setInterval(fetchSignals, 15000);
    return () => clearInterval(interval);
  }, []);

  // Initialize simple chart placeholder
  useEffect(() => {
    const fetchCandles = async () => {
      try {
        const response = await fetch('/api/candles');
        const candles: Candle[] = await response.json();
        console.log('Candles loaded:', candles.length);
      } catch (error) {
        console.error('Failed to fetch candles:', error);
      }
    };

    fetchCandles();
  }, []);

  const formatCurrency = (value: number): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0
    }).format(value);
  };

  const getRegimeColor = (regime: string): string => {
    switch (regime) {
      case 'TRENDING_UP': return 'rgba(34, 197, 94, 0.1)';
      case 'TRENDING_DOWN': return 'rgba(239, 68, 68, 0.1)';
      case 'VOLATILE': return 'rgba(245, 158, 11, 0.1)';
      case 'RISK': return 'rgba(239, 68, 68, 0.1)';
      default: return 'rgba(156, 163, 175, 0.1)';
    }
  };

  const getRiskColor = (risk: string): string => {
    switch (risk) {
      case 'LOW': return '#16A34A';
      case 'MEDIUM': return '#F59E0B';
      case 'HIGH': return '#F59E0B';
      case 'CRITICAL': return '#EF4444';
      default: return '#9CA3AF';
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F14] text-[#E5E7EB] font-mono text-sm">
      {/* TOP SYSTEM STRIP */}
      <header className="fixed top-0 left-0 right-0 h-6 bg-[#111827] border-b border-[#1F2937] z-50">
        <div className="h-full flex items-center px-4">
          <div className="flex items-center space-x-8">
            <span className="text-white font-bold">BTC TERMINAL PRO</span>
            <span className="text-[#9CA3AF]">BTC:</span>
            <span className="text-white font-bold">
              {priceData ? priceData.price.toFixed(2) : '---'}
            </span>
            <span className="text-[#9CA3AF]">|</span>
            <span className="text-white">REGIME:</span>
            <span 
              className="font-bold px-2"
              style={{ backgroundColor: signalData ? getRegimeColor(signalData.regime) : 'rgba(156, 163, 175, 0.1)' }}
            >
              {signalData ? signalData.regime : '---'}
            </span>
            <span className="text-[#9CA3AF]">|</span>
            <span className="text-white">RISK:</span>
            <span 
              className="font-bold px-2"
              style={{ color: '#16A34A' }}
            >
              LOW
            </span>
            <span className="text-[#9CA3AF]">|</span>
            <span className="text-white">PnL:</span>
            <span 
              className="font-bold px-2"
              style={{ color: '#16A34A' }}
            >
              +2.31%
            </span>
            <span className="text-[#9CA3AF]">|</span>
            <span className="text-white">LATENCY:</span>
            <span className="text-white font-bold">128ms</span>
          </div>
        </div>
      </header>

      <div className="flex h-[calc(100vh-1.5rem)]">
        {/* LEFT NAV / SYSTEM STATE */}
        <aside className="w-80 bg-[#111827] border-r border-[#1F2937] flex flex-col">
          {/* REGIME TREE */}
          <div className="p-4 border-b border-[#1F2937]">
            <div className="text-[#9CA3AF] text-xs font-bold mb-3">REGIME</div>
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <div className={`w-2 h-2 rounded-full ${signalData?.regime === 'TRENDING_UP' ? 'bg-[#16A34A]' : 'bg-[#9CA3AF]'}`}></div>
                <span className={`${signalData?.regime === 'TRENDING_UP' ? 'text-white' : 'text-[#9CA3AF]'}`}>TRENDING_UP</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className={`w-2 h-2 rounded-full ${signalData?.regime === 'TRENDING_DOWN' ? 'bg-[#16A34A]' : 'bg-[#9CA3AF]'}`}></div>
                <span className={`${signalData?.regime === 'TRENDING_DOWN' ? 'text-white' : 'text-[#9CA3AF]'}`}>TRENDING_DOWN</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className={`w-2 h-2 rounded-full ${signalData?.regime === 'MEAN_REVERTING' ? 'bg-[#16A34A]' : 'bg-[#9CA3AF]'}`}></div>
                <span className={`${signalData?.regime === 'MEAN_REVERTING' ? 'text-white' : 'text-[#9CA3AF]'}`}>MEAN_REVERTING</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className={`w-2 h-2 rounded-full ${signalData?.regime === 'VOLATILE' ? 'bg-[#16A34A]' : 'bg-[#9CA3AF]'}`}></div>
                <span className={`${signalData?.regime === 'VOLATILE' ? 'text-white' : 'text-[#9CA3AF]'}`}>VOLATILE</span>
              </div>
            </div>
          </div>

          {/* MARKET STATE */}
          <div className="p-4 border-b border-[#1F2937]">
            <div className="text-[#9CA3AF] text-xs font-bold mb-3">MARKET STATE</div>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">BID</span>
                <span className="text-white">{priceData ? formatCurrency(priceData.bid) : '---'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">ASK</span>
                <span className="text-white">{priceData ? formatCurrency(priceData.ask) : '---'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">SPREAD</span>
                <span className="text-white">{priceData ? priceData.spread.toFixed(2) : '---'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">VOL 24H</span>
                <span className="text-white">{priceData ? priceData.volume24h.toFixed(2) : '---'}</span>
              </div>
            </div>
          </div>

          {/* RISK STATUS */}
          <div className="p-4 border-b border-[#1F2937]">
            <div className="text-[#9CA3AF] text-xs font-bold mb-3">RISK STATUS</div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">EXPOSURE</span>
                <span className="text-white">$25,000</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">DRAWDOWN</span>
                <span className="text-[#F59E0B]">-$1,234</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">VAR 95%</span>
                <span className="text-white">$2,345</span>
              </div>
            </div>
          </div>

          {/* ACTIVE EVENTS */}
          <div className="flex-1 p-4">
            <div className="text-[#9CA3AF] text-xs font-bold mb-3">ACTIVE EVENTS</div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-[#22D3EE] rounded-full animate-pulse"></div>
                <span className="text-white">Signal Generated</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-[#16A34A] rounded-full"></div>
                <span className="text-white">Position Opened</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-[#F59E0B] rounded-full"></div>
                <span className="text-white">Risk Limit Alert</span>
              </div>
            </div>
          </div>
        </aside>

        {/* MAIN DATA WORKSPACE */}
        <main className="flex-1 flex pb-20">
          {/* CHART + SIGNAL STACK */}
          <div className="flex-1 relative">
            {/* CHART */}
            <div className="absolute inset-0 bg-[#111827] flex items-center justify-center">
              <div className="text-center">
                <div className="text-[#9CA3AF] text-sm mb-2">BTC/USD 15M CANDLESTICK CHART</div>
                <div className="text-[#6B7280] text-xs">Loading real-time data...</div>
              </div>
            </div>

            {/* SIGNAL OVERLAY */}
            <div className="absolute top-4 left-4 right-4 space-y-2">
              {signalData && (
                <div
                  className={`p-3 border cursor-pointer transition-all ${
                    selectedSignal === 'main'
                      ? 'bg-[#22D3EE] border-[#22D3EE]'
                      : signalData.verdict === 'YES'
                      ? 'bg-[#111827] border-[#22D3EE] hover:bg-[#22D3EE]/10'
                      : signalData.verdict === 'NO'
                      ? 'bg-[#111827] border-[#EF4444] hover:bg-[#EF4444]/10'
                      : 'bg-[#111827] border-[#1F2937] opacity-50'
                  }`}
                  onClick={() => setSelectedSignal(selectedSignal === 'main' ? null : 'main')}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-xs font-bold ${
                      signalData.verdict === 'YES' ? 'text-[#16A34A]' : 
                      signalData.verdict === 'NO' ? 'text-[#EF4444]' : 
                      'text-[#9CA3AF]'
                    }`}>
                      {signalData.verdict} ({signalData.confidence.toFixed(2)})
                    </span>
                    <span className="text-xs px-2 py-1 bg-[#111827] text-[#9CA3AF]">
                      READY
                    </span>
                  </div>
                  
                  <div className="space-y-1 text-xs">
                    <div className="text-[#9CA3AF]">• RSI: {(signalData.signals.rsi * 100).toFixed(1)}</div>
                    <div className="text-[#9CA3AF]">• EMA Cross: {signalData.signals.ema_cross > 0.5 ? 'BULLISH' : 'BEARISH'}</div>
                    <div className="text-[#9CA3AF]">• MACD: {signalData.signals.macd > 0.5 ? 'BULLISH' : 'BEARISH'}</div>
                  </div>
                  
                  <div className="flex justify-between items-center pt-2 border-t border-[#1F2937]">
                    <span className="text-xs font-bold text-[#16A34A]">
                      Risk: APPROVED
                    </span>
                    {signalData.verdict !== 'SKIP' && (
                      <button className="text-xs bg-[#16A34A] text-white px-2 py-1 hover:bg-[#22D3EE]">
                        EXECUTE
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* EXECUTION PANEL */}
          <div className="w-80 bg-[#111827] border-l border-[#1F2937] p-4">
            <div className="text-[#9CA3AF] text-xs font-bold mb-4">EXECUTION PANEL</div>
            
            {selectedSignal && signalData && (
              <div className="space-y-4">
                <div className="bg-[#1F2937] p-3 border border-[#2D3748]">
                  <div className="text-xs text-[#9CA3AF] mb-2">SIGNAL MAIN</div>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-[#9CA3AF]">DECISION</span>
                      <span className="text-white font-bold">{signalData.verdict}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#9CA3AF]">CONFIDENCE</span>
                      <span className="text-white font-bold">
                        {signalData.confidence.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#9CA3AF]">EXPOSURE</span>
                      <span className="text-white font-bold">$10,000</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-[#16A34A] rounded-full"></div>
                    <div className="text-xs text-white">
                      <div className="font-bold">SIGNAL GENERATED</div>
                      <div className="text-[#9CA3AF]">12:01:22</div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-[#16A34A] rounded-full"></div>
                    <div className="text-xs text-white">
                      <div className="font-bold">RISK CHECK PASSED</div>
                      <div className="text-[#9CA3AF]">12:01:24</div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-[#F59E0B] rounded-full animate-pulse"></div>
                    <div className="text-xs text-white">
                      <div className="font-bold">ORDER PLACED</div>
                      <div className="text-[#9CA3AF]">12:01:25</div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-[#16A34A] rounded-full"></div>
                    <div className="text-xs text-white">
                      <div className="font-bold">EXECUTED</div>
                      <div className="text-[#9CA3AF]">12:01:26</div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-[#16A34A] rounded-full"></div>
                    <div className="text-xs text-white">
                      <div className="font-bold">CONFIRMED</div>
                      <div className="text-[#9CA3AF]">12:01:27</div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-[#1F2937]">
                  <button className="w-full bg-[#EF4444] text-white py-2 text-xs font-bold hover:bg-[#DC2626]">
                    KILL ALL POSITIONS
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* LIVE TAPE */}
      <footer className="fixed bottom-0 left-0 right-0 h-20 bg-[#111827] border-t border-[#1F2937] overflow-hidden">
        <div className="h-full overflow-y-auto p-2 space-y-1">
          {events.map((event, index) => (
            <div key={index} className="text-xs font-mono">
              <span className="text-[#9CA3AF]">[{event.timestamp}]</span>
              <span className={`ml-2 ${
                event.type === 'signal' ? 'text-[#22D3EE]' :
                event.type === 'regime' ? 'text-white' :
                event.type === 'risk' ? 'text-[#F59E0B]' :
                'text-[#16A34A]'
              }`}>
                {event.message}
              </span>
            </div>
          ))}
        </div>
      </footer>
    </div>
  );
}
