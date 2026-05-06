import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  try {
    const response = await fetch(
      'https://min-api.cryptocompare.com/data/v2/histominute?fsym=BTC&tsym=USD&limit=100&aggregate=15',
      {
        headers: {
          'Accept': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`CryptoCompare API error: ${response.status}`);
    }

    const data = await response.json();
    
    if (data.Response !== 'Success') {
      throw new Error(`CryptoCompare API error: ${data.Message}`);
    }

    const candles = data.Data.Data.map((item: any) => ({
      time: item.time * 1000, // Convert to milliseconds
      open: item.open,
      high: item.high,
      low: item.low,
      close: item.close,
      volume: item.volumefrom,
    }));

    return NextResponse.json(candles);
  } catch (error) {
    console.error('Candles API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch candle data' },
      { status: 500 }
    );
  }
}
