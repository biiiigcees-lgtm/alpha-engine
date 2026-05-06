'use client';

import React, { useState, useEffect } from 'react';

interface DashboardMetrics {
  totalPnL: number;
  winRate: number;
  sharpeRatio: number;
  maxDrawdown: number;
  totalTrades: number;
  activeSignals: number;
  systemHealth: number;
  riskScore: number;
}

interface ChartData {
  timestamp: number;
  value: number;
  label: string;
}

export default function VisualDashboard() {
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    totalPnL: 23456.78,
    winRate: 0.73,
    sharpeRatio: 2.34,
    maxDrawdown: -5234.12,
    totalTrades: 1247,
    activeSignals: 3,
    systemHealth: 0.85,
    riskScore: 42
  });

  const [chartData, setChartData] = useState<ChartData[]>([]);
  const [selectedTimeframe, setSelectedTimeframe] = useState('1D');

  useEffect(() => {
    const data: ChartData[] = [];
    const now = Date.now();
    for (let i = 23; i >= 0; i--) {
      data.push({
        timestamp: now - (i * 3600000),
        value: 67432 + Math.sin(i * 0.3) * 500 + Math.random() * 100,
        label: new Date(now - (i * 3600000)).toLocaleTimeString()
      });
    }
    setChartData(data);
  }, []);

  const formatCurrency = (value: number): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0
    }).format(value);
  };

  const formatPercent = (value: number): string => {
    return `${(value * 100).toFixed(2)}%`;
  };

  const getHealthColor = (health: number): string => {
    if (health >= 0.8) return '#22C55E';
    if (health >= 0.6) return '#F59E0B';
    if (health >= 0.4) return '#FFAA00';
    return '#EF4444';
  };

  const getRiskColor = (score: number): string => {
    if (score <= 30) return '#22C55E';
    if (score <= 50) return '#F59E0B';
    if (score <= 70) return '#FFAA00';
    return '#EF4444';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white">
      <div className="fixed inset-0 opacity-10">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-cyan-500/10 to-transparent"></div>
        <div className="absolute inset-0">
          {[...Array(20)].map((_, i) => (
            <div
              key={i}
              className="absolute h-px bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent"
              style={{
                top: `${i * 5}%`,
                left: '0',
                right: '0',
                transform: `rotate(${Math.sin(i * 0.5) * 2}deg)`,
                animation: `pulse ${3 + i * 0.1}s ease-in-out infinite`
              }}
            />
          ))}
        </div>
      </div>

      <div className="relative z-10 p-6">
        <header className="mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full animate-pulse"></div>
                <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                  BTC TERMINAL PRO
                </h1>
              </div>
              <div className="text-sm text-gray-400">
                <span className="text-cyan-400">●</span> Live Trading Dashboard
              </div>
            </div>
            <div className="text-sm text-gray-400">
              {new Date().toLocaleString()}
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-400 text-sm">Total P&L</span>
              <span className="text-green-400 text-xs">+12.3%</span>
            </div>
            <div className="text-3xl font-bold text-green-400">
              {formatCurrency(metrics.totalPnL)}
            </div>
            <div className="text-xs text-gray-400 mt-2">
              YTD Performance
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-400 text-sm">Win Rate</span>
              <span className="text-cyan-400 text-xs">Excellent</span>
            </div>
            <div className="text-3xl font-bold text-cyan-400">
              {formatPercent(metrics.winRate)}
            </div>
            <div className="text-xs text-gray-400 mt-2">
              1,247 Trades
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-400 text-sm">Sharpe Ratio</span>
              <span className="text-green-400 text-xs">Strong</span>
            </div>
            <div className="text-3xl font-bold text-green-400">
              {metrics.sharpeRatio.toFixed(2)}
            </div>
            <div className="text-xs text-gray-400 mt-2">
              Risk-Adjusted Returns
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-400 text-sm">Max Drawdown</span>
              <span className="text-yellow-400 text-xs">Controlled</span>
            </div>
            <div className="text-3xl font-bold text-yellow-400">
              {formatCurrency(Math.abs(metrics.maxDrawdown))}
            </div>
            <div className="text-xs text-gray-400 mt-2">
              Within Limits
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Performance</h3>
              <div className="flex space-x-2">
                {['1H', '4H', '1D', '1W'].map((tf) => (
                  <button
                    key={tf}
                    onClick={() => setSelectedTimeframe(tf)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                      selectedTimeframe === tf
                        ? 'bg-cyan-500 text-white'
                        : 'bg-white/10 text-gray-400 hover:bg-white/20'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-64 relative">
              <svg className="w-full h-full" viewBox="0 0 400 200">
                {[...Array(5)].map((_, i) => (
                  <line
                    key={`h-${i}`}
                    x1="0"
                    y1={40 + i * 40}
                    x2="400"
                    y2={40 + i * 40}
                    stroke="rgba(255,255,255,0.1)"
                    strokeWidth="1"
                  />
                ))}
                {[...Array(8)].map((_, i) => (
                  <line
                    key={`v-${i}`}
                    x1={50 + i * 50}
                    y1="0"
                    x2={50 + i * 50}
                    y2="200"
                    stroke="rgba(255,255,255,0.1)"
                    strokeWidth="1"
                  />
                ))}
                
                <polyline
                  points={chartData.map((point, i) => `${i * 17},${200 - (point.value - 67432) / 5}`).join(' ')}
                  fill="none"
                  stroke="url(#gradient)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                
                <defs>
                  <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#22D3EE" />
                    <stop offset="100%" stopColor="#22C55E" />
                  </linearGradient>
                </defs>
              </svg>
              
              {chartData.map((point, i) => (
                <div
                  key={i}
                  className="absolute w-2 h-2 bg-cyan-400 rounded-full transform -translate-x-1 -translate-y-1 opacity-0 hover:opacity-100 transition-opacity"
                  style={{
                    left: `${i * 17}px`,
                    top: `${200 - (point.value - 67432) / 5}px`
                  }}
                  title={`${point.label}: ${point.value.toFixed(2)}`}
                />
              ))}
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
            <h3 className="text-lg font-semibold text-white mb-4">System Health</h3>
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-gray-400 text-sm">Overall Health</span>
                  <span className="text-xs font-medium" style={{ color: getHealthColor(metrics.systemHealth) }}>
                    {metrics.systemHealth >= 0.8 ? 'Excellent' : 
                     metrics.systemHealth >= 0.6 ? 'Good' : 
                     metrics.systemHealth >= 0.4 ? 'Fair' : 'Poor'}
                  </span>
                </div>
                <div className="w-full bg-gray-800 rounded-full h-3 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 to-green-500 transition-all duration-500"
                    style={{ width: `${metrics.systemHealth * 100}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-gray-400 text-sm">Risk Score</span>
                  <span className="text-xs font-medium" style={{ color: getRiskColor(metrics.riskScore) }}>
                    {metrics.riskScore <= 30 ? 'Low' : 
                     metrics.riskScore <= 50 ? 'Medium' : 
                     metrics.riskScore <= 70 ? 'High' : 'Critical'}
                  </span>
                </div>
                <div className="w-full bg-gray-800 rounded-full h-3 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r transition-all duration-500"
                    style={{
                      width: `${metrics.riskScore}%`,
                      background: `linear-gradient(to right, ${getRiskColor(metrics.riskScore)} 0%, ${getRiskColor(metrics.riskScore)} 100%)`
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white/5 rounded-lg p-4">
                  <div className="text-2xl font-bold text-cyan-400">{metrics.totalTrades}</div>
                  <div className="text-xs text-gray-400">Total Trades</div>
                </div>
                <div className="bg-white/5 rounded-lg p-4">
                  <div className="text-2xl font-bold text-green-400">{metrics.activeSignals}</div>
                  <div className="text-xs text-gray-400">Active Signals</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
          <h3 className="text-lg font-semibold text-white mb-4">Live Activity</h3>
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {[
              { type: 'signal', message: 'Bayesian signal generated: BTC_75000_15M UP with 73% confidence', time: '2 min ago', status: 'success' },
              { type: 'execution', message: 'Order filled: BTC_75000_15M BUY 100 @ $67,432.15', time: '5 min ago', status: 'success' },
              { type: 'risk', message: 'Risk limit breach detected: Drawdown exceeded 15% limit', time: '8 min ago', status: 'warning' },
              { type: 'system', message: 'Regime transition: MEAN_REVERTING → TRENDING_UP', time: '12 min ago', status: 'info' },
              { type: 'execution', message: 'Order filled: ETH_4000_15M SELL 50 @ $2,891.45', time: '15 min ago', status: 'success' }
            ].map((activity, index) => (
              <div key={index} className="flex items-start space-x-3 p-3 bg-white/5 rounded-lg border border-white/10">
                <div className={`w-2 h-2 rounded-full mt-1 ${
                  activity.status === 'success' ? 'bg-green-400' :
                  activity.status === 'warning' ? 'bg-yellow-400' :
                  activity.status === 'error' ? 'bg-red-400' :
                  'bg-cyan-400'
                }`}></div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-gray-400">{activity.time}</span>
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      activity.type === 'signal' ? 'bg-cyan-500/20 text-cyan-400' :
                      activity.type === 'execution' ? 'bg-green-500/20 text-green-400' :
                      activity.type === 'risk' ? 'bg-yellow-500/20 text-yellow-400' :
                      'bg-blue-500/20 text-blue-400'
                    }`}>
                      {activity.type.toUpperCase()}
                    </span>
                  </div>
                  <div className="text-sm text-white">{activity.message}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
