import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const wsUrl = process.env.KALSHI_WS_URL || 'wss://api.effective.kalshi.com/v1/ws';
  
  // For serverless, we'll return connection info rather than proxy WebSocket
  return NextResponse.json({
    status: 'websocket_info',
    ws_url: wsUrl,
    message: 'WebSocket connection handled client-side in production'
  });
}

export async function POST(request: NextRequest) {
  try {
    const { action, data } = await request.json();
    
    if (action === 'get_market_data') {
      // Mock market data for now - in production this would connect to Kalshi
      return NextResponse.json({
        type: 'init',
        data: {
          topOpportunities: [
            {
              id: 'demo-1',
              eventKey: 'BTC_75000_2026-06-01',
              type: 'arb',
              edge: 0.043,
              confidence: 0.70,
              liquidity: 50000,
              timestamp: Date.now()
            },
            {
              id: 'demo-2', 
              eventKey: 'ETH_4000_2026-06-01',
              type: 'mispricing',
              edge: 0.036,
              confidence: 0.70,
              liquidity: 75000,
              timestamp: Date.now()
            }
          ],
          mode: 'signal-only'
        }
      });
    }
    
    return NextResponse.json({ status: 'ok', action });
  } catch (error) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}
