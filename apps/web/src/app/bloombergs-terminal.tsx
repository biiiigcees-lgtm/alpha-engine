'use client';

import React, { useState, useEffect } from 'react';

interface SystemState {
  regime: string;
  price: number;
  riskState: string;
  exposure: number;
  pnl: number;
  latency: number;
}

interface Signal {
  id: string;
  type: 'YES' | 'NO';
  confidence: number;
  reason: string[];
  risk: 'APPROVED' | 'REJECTED';
  execution: 'READY' | 'PENDING' | 'EXECUTED' | 'CONFIRMED';
}

interface Event {
  timestamp: string;
  type: 'signal' | 'regime' | 'risk' | 'execution';
  message: string;
}

export default function BloombergsTerminal() {
  const [systemState, setSystemState] = useState<SystemState>({
    regime: 'TRENDING_UP',
    price: 42345.67,
    riskState: 'LOW',
    exposure: 25000,
    pnl: 2.31,
    latency: 128
  });

  const [signals, setSignals] = useState<Signal[]>([
    {
      id: 'SIG_001',
      type: 'YES',
      confidence: 0.73,
      reason: ['Momentum expansion detected', 'Volatility increasing', 'Regime alignment: TRENDING_UP'],
      risk: 'APPROVED',
      execution: 'READY'
    },
    {
      id: 'SIG_002', 
      type: 'NO',
      confidence: 0.68,
      reason: ['Mean reversion signal', 'Resistance at 42500', 'Risk limit breach'],
      risk: 'REJECTED',
      execution: 'READY'
    }
  ]);

  const [events, setEvents] = useState<Event[]>([
    { timestamp: '12:01:22', type: 'signal', message: 'Signal generated (0.73 YES)' },
    { timestamp: '12:01:23', type: 'regime', message: 'Regime confirmed: TRENDING_UP' },
    { timestamp: '12:01:24', type: 'risk', message: 'Risk check passed' },
    { timestamp: '12:01:25', type: 'execution', message: 'Order executed' }
  ]);

  const [selectedSignal, setSelectedSignal] = useState<string | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setSystemState(prev => ({
        ...prev,
        price: prev.price + (Math.random() - 0.5) * 10,
        latency: 120 + Math.floor(Math.random() * 20)
      }));
    }, 1000);

    return () => clearInterval(interval);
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
            <span className="text-white font-bold">{systemState.price.toFixed(2)}</span>
            <span className="text-[#9CA3AF]">|</span>
            <span className="text-white">REGIME:</span>
            <span 
              className="font-bold px-2"
              style={{ backgroundColor: getRegimeColor(systemState.regime) }}
            >
              {systemState.regime}
            </span>
            <span className="text-[#9CA3AF]">|</span>
            <span className="text-white">RISK:</span>
            <span 
              className="font-bold px-2"
              style={{ color: getRiskColor(systemState.riskState) }}
            >
              {systemState.riskState}
            </span>
            <span className="text-[#9CA3AF]">|</span>
            <span className="text-white">PnL:</span>
            <span 
              className="font-bold px-2"
              style={{ color: systemState.pnl >= 0 ? '#16A34A' : '#EF4444' }}
            >
              {systemState.pnl >= 0 ? '+' : ''}{systemState.pnl.toFixed(2)}%
            </span>
            <span className="text-[#9CA3AF]">|</span>
            <span className="text-white">LATENCY:</span>
            <span className="text-white font-bold">{systemState.latency}ms</span>
          </div>
        </div>
      </header>

      <div className="flex h-screen pt-6">
        {/* LEFT NAV / SYSTEM STATE */}
        <aside className="w-80 bg-[#111827] border-r border-[#1F2937] flex flex-col">
          {/* REGIME TREE */}
          <div className="p-4 border-b border-[#1F2937]">
            <div className="text-[#9CA3AF] text-xs font-bold mb-3">REGIME</div>
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-[#16A34A] rounded-full"></div>
                <span className="text-white">TRENDING_UP</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-[#9CA3AF] rounded-full"></div>
                <span className="text-[#9CA3AF]">MEAN_REVERTING</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-[#9CA3AF] rounded-full"></div>
                <span className="text-[#9CA3AF]">VOLATILE</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-[#9CA3AF] rounded-full"></div>
                <span className="text-[#9CA3AF]">RISK</span>
              </div>
            </div>
          </div>

          {/* MARKET STATE */}
          <div className="p-4 border-b border-[#1F2937]">
            <div className="text-[#9CA3AF] text-xs font-bold mb-3">MARKET STATE</div>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">BID</span>
                <span className="text-white">{formatCurrency(systemState.price - 5)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">ASK</span>
                <span className="text-white">{formatCurrency(systemState.price + 5)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">SPREAD</span>
                <span className="text-white">10</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">VOL 24H</span>
                <span className="text-white">2.34%</span>
              </div>
            </div>
          </div>

          {/* RISK STATUS */}
          <div className="p-4 border-b border-[#1F2937]">
            <div className="text-[#9CA3AF] text-xs font-bold mb-3">RISK STATUS</div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">EXPOSURE</span>
                <span className="text-white">{formatCurrency(systemState.exposure)}</span>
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
        <main className="flex-1 flex">
          {/* CHART + SIGNAL STACK */}
          <div className="flex-1 relative">
            {/* CHART */}
            <div className="absolute inset-0">
              <svg className="w-full h-full" viewBox="0 0 800 400">
                {/* REGIME SHADING */}
                <rect 
                  x="0" y="0" width="800" height="400" 
                  fill={getRegimeColor(systemState.regime)}
                  opacity="0.05"
                />
                
                {/* GRID LINES */}
                {[...Array(9)].map((_, i) => (
                  <line
                    key={`h-${i}`}
                    x1="0" y1={50 + i * 40}
                    x2="800" y2={50 + i * 40}
                    stroke="#1F2937"
                    strokeWidth="1"
                  />
                ))}
                {[...Array(17)].map((_, i) => (
                  <line
                    key={`v-${i}`}
                    x1={50 + i * 50}
                    y1="0"
                    x2={50 + i * 50}
                    y2="400"
                    stroke="#1F2937"
                    strokeWidth="1"
                  />
                ))}
                
                {/* PRICE LINE */}
                <polyline
                  points="50,200 150,180 250,160 350,170 450,150 550,140 650,145 750,135"
                  fill="none"
                  stroke="#22D3EE"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                
                {/* 15M EXPIRY LINE */}
                <line
                  x1="0" y1="320" x2="800" y2="320"
                  stroke="#EF4444"
                  strokeWidth="1"
                  strokeDasharray="5,5"
                  opacity="0.5"
                />
                
                {/* VERTICAL EXPIRY MARKER */}
                <text x="780" y="315" fill="#EF4444" fontSize="10" textAnchor="end">15M</text>
              </svg>
            </div>

            {/* SIGNAL OVERLAY */}
            <div className="absolute top-4 left-4 right-4 space-y-2">
              {signals.map((signal) => (
                <div
                  key={signal.id}
                  className={`p-3 border cursor-pointer transition-all ${
                    selectedSignal === signal.id
                      ? 'bg-[#22D3EE] border-[#22D3EE]'
                      : signal.risk === 'APPROVED'
                      ? 'bg-[#111827] border-[#22D3EE] hover:bg-[#22D3EE]/10'
                      : 'bg-[#111827] border-[#1F2937] opacity-50'
                  }`}
                  onClick={() => setSelectedSignal(signal.id === selectedSignal ? null : signal.id)}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-xs font-bold ${
                      signal.type === 'YES' ? 'text-[#16A34A]' : 'text-[#EF4444]'
                    }`}>
                      {signal.type} ({signal.confidence.toFixed(2)})
                    </span>
                    <span className={`text-xs px-2 py-1 ${
                      signal.execution === 'EXECUTED' ? 'bg-[#16A34A] text-white' :
                      signal.execution === 'PENDING' ? 'bg-[#F59E0B] text-black' :
                      'bg-[#111827] text-[#9CA3AF]'
                    }`}>
                      {signal.execution}
                    </span>
                  </div>
                  
                  <div className="space-y-1 text-xs">
                    {signal.reason.map((reason, i) => (
                      <div key={i} className="text-[#9CA3AF]">• {reason}</div>
                    ))}
                  </div>
                  
                  <div className="flex justify-between items-center pt-2 border-t border-[#1F2937]">
                    <span className={`text-xs font-bold ${
                      signal.risk === 'APPROVED' ? 'text-[#16A34A]' : 'text-[#EF4444]'
                    }`}>
                      Risk: {signal.risk}
                    </span>
                    {signal.risk === 'APPROVED' && signal.execution === 'READY' && (
                      <button className="text-xs bg-[#16A34A] text-white px-2 py-1 hover:bg-[#22D3EE]">
                        EXECUTE
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* EXECUTION PANEL */}
          <div className="w-80 bg-[#111827] border-l border-[#1F2937] p-4">
            <div className="text-[#9CA3AF] text-xs font-bold mb-4">EXECUTION PANEL</div>
            
            {selectedSignal && (
              <div className="space-y-4">
                <div className="bg-[#1F2937] p-3 border border-[#2D3748]">
                  <div className="text-xs text-[#9CA3AF] mb-2">SIGNAL {selectedSignal}</div>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-[#9CA3AF]">DECISION</span>
                      <span className="text-white font-bold">YES</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#9CA3AF]">CONFIDENCE</span>
                      <span className="text-white font-bold">
                        {signals.find(s => s.id === selectedSignal)?.confidence.toFixed(2)}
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
