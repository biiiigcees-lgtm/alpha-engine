import { redis } from "@alpha/redis/client";
import { normalizeKalshiRestMarket } from "@alpha/core/kalshi/normalize";
import { loadConfig } from "@alpha/core/kalshi/auth";
import type { NormalizedMarket } from "@alpha/contracts";

// ─── CONFIGURATION ────────────────────────────────
const config = loadConfig();

// ─── STATE ────────────────────────────────────────
let isPolling = false;

// ─── REST POLLING ────────────────────────────────────────
const POLL_INTERVAL_MS = 5000; // 5 seconds

async function fetchOpenMarkets(): Promise<void> {
  if (!config.tickers || config.tickers.length === 0) {
    console.log("[kalshi-rest] no tickers configured");
    return;
  }

  const baseUrl = config.env === "demo"
    ? "https://external-api.demo.kalshi.co/trade-api/v2"
    : "https://external-api.kalshi.com/trade-api/v2";

  for (const ticker of config.tickers) {
    try {
      const url = `${baseUrl}/markets?series_ticker=${ticker}&status=open`;
      const response = await fetch(url);
      const data = await response.json();

      if (data.markets) {
        for (const market of data.markets) {
          const normalized = normalizeKalshiRestMarket(market);
          await redis.publish("market:raw", JSON.stringify(normalized));
          console.log(
            `[kalshi-rest] → ${normalized.eventKey} p=${normalized.price.toFixed(3)} liq=${normalized.liquidity}`
          );
        }
      }
    } catch (err) {
      console.error(`[kalshi-rest] fetch error for ${ticker}:`, err);
    }
  }
}

// ─── START ────────────────────────────────────────────────
async function start() {
  await redis.connect();
  console.log("[kalshi-rest] polling adapter started");

  // Start polling
  isPolling = true;
  await fetchOpenMarkets();

  // Continue polling
  setInterval(fetchOpenMarkets, POLL_INTERVAL_MS);
}

// ─── HEALTH CHECK ────────────────────────────────────────
export function isHealthy(): boolean {
  return isPolling;
}

start().catch((err) => {
  console.error("[kalshi-rest] fatal:", err);
  process.exit(1);
});
