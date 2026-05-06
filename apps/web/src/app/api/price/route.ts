import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  try {
    const response = await fetch('https://api.exchange.coinbase.com/products/BTC-USD/ticker', {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Coinbase API error: ${response.status}`);
    }

    const data = await response.json();
    
    const price = parseFloat(data.price);
    const bid = parseFloat(data.bid);
    const ask = parseFloat(data.ask);
    const spread = ask - bid;
    const volume24h = parseFloat(data.volume);

    return NextResponse.json({
      price,
      bid,
      ask,
      spread,
      volume24h,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error('Price API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch price data' },
      { status: 500 }
    );
  }
}
