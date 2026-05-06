import { KalshiWsTickerMsg, KalshiRestMarket } from "@alpha/contracts/kalshi";
import type { NormalizedMarket, Platform } from "@alpha/contracts";
import { generateId, humanEventKey } from "@alpha/utils";

// ─── EVENT KEY STANDARDIZATION ────────────────────────────────
// Kalshi ticker format: KXHIGHNY-23NOV07-B54
// Parse into: asset=KXHIGHNY, condition=23NOV07, expiry=B54

export function buildEventKey(ticker: string): string {
  const parts = ticker.split("-");
  if (parts.length !== 3) return ticker; // Fallback for unexpected format
  const [asset, condition, expiry] = parts;
  return `${asset}_${condition}_${expiry}`;
}

// ─── TICKER NORMALIZATION ───────────────────────────────────
export function normalizeKalshiTicker(raw: KalshiWsTickerMsg): NormalizedMarket {
  const eventKey = buildEventKey(raw.msg.market_ticker);
  const price = parseFloat(raw.msg.yes_bid_dollars);
  const impliedProbability = price / 1.0; // Kalshi prices are 0–1 dollar range

  return {
    id: generateId("kalshi"),
    platform: "kalshi" as Platform,
    eventKey,
    outcome: "YES", // Ticker represents YES price
    price,
    impliedProbability,
    liquidity: parseFloat(raw.msg.volume_fp) || 0,
    timestamp: Date.now(),
  };
}

// ─── REST MARKET NORMALIZATION ─────────────────────────────────
export function normalizeKalshiRestMarket(raw: KalshiRestMarket): NormalizedMarket {
  const eventKey = buildEventKey(raw.event_ticker);
  const yesPrice = parseFloat(raw.yes_bid_dollars);
  const noPrice = parseFloat(raw.yes_ask_dollars);
  
  // Use mid-price for implied probability
  const midPrice = (yesPrice + noPrice) / 2;
  const impliedProbability = midPrice / 1.0;

  return {
    id: generateId("kalshi"),
    platform: "kalshi" as Platform,
    eventKey,
    outcome: "YES", // Default to YES side
    price: midPrice,
    impliedProbability,
    liquidity: parseFloat(raw.liquidity_dollars) || parseFloat(raw.volume_fp) || 0,
    timestamp: Date.now(),
  };
}
