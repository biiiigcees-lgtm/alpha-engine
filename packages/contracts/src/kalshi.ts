// ─── KALSHI RAW TYPES ───────────────────────────────────────
// Directly from Kalshi WebSocket API documentation

export interface KalshiWsTickerMsg {
  type: "ticker";
  msg: {
    market_ticker: string;
    yes_bid_dollars: string;
    yes_ask_dollars: string;
    last_price_dollars: string;
    volume_fp: string;
    volume_24h_fp: string;
  };
}

export interface KalshiWsOrderbookSnapshotMsg {
  type: "orderbook_snapshot";
  msg: {
    market_ticker: string;
    bids: Array<{
      price: number;
      size: number;
    }>;
    asks: Array<{
      price: number;
      size: number;
    }>;
    sequence: number;
  };
}

export interface KalshiWsOrderbookDeltaMsg {
  type: "orderbook_delta";
  msg: {
    market_ticker: string;
    bids: Array<{
      price: number;
      size: number;
    }>;
    asks: Array<{
      price: number;
      size: number;
    }>;
    sequence: number;
  };
}

export interface KalshiRestMarket {
  ticker: string;
  event_ticker: string;
  title: string;
  subtitle: string;
  yes_bid_dollars: string;
  yes_ask_dollars: string;
  last_price_dollars: string;
  volume_fp: string;
  volume_24h_fp: string;
  open_interest_fp: string;
  status: "initialized" | "open" | "closed" | "settled";
  created_time: string;
  updated_time: string;
  open_time?: string;
  close_time?: string;
  settlement_timer_seconds: number;
  result: "yes" | "no";
  can_close_early: boolean;
  fractionable_trading_enabled: boolean;
  notional_value_dollars: string;
  previous_yes_bid_dollars: string;
  previous_yes_ask_dollars: string;
  previous_price_dollars: string;
  liquidity_dollars: string;
  expiration_value: string;
  rules_primary: string;
  rules_secondary: string;
  price_level_structure: string;
  price_ranges: Array<{
    start: string;
    end: string;
    step: string;
  }>;
  strike_type: "greater" | "less" | "functional";
  floor_strike: number;
  cap_strike: number;
  functional_strike?: string;
  custom_strike?: Record<string, string>;
  mve_collection_ticker?: string;
  mve_selected_legs?: Array<{
    event_ticker: string;
    market_ticker: string;
    side: "BUY" | "SELL";
    yes_settlement_value_dollars: string;
  }>;
  primary_participant_key?: string;
  is_provisional: boolean;
}

export interface KalshiIngestConfig {
  apiKeyId: string;
  privateKeyPath: string;
  env: "demo" | "prod";
  tickers: string[];
}
