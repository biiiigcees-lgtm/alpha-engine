import { redis } from "@alpha/redis/client";
import { normalizeKalshiTicker } from "@alpha/core/kalshi/normalize";
import { loadConfig, createWsHeaders } from "@alpha/core/kalshi/auth";
import { CircuitBreaker } from "@alpha/core/kalshi/circuit-breaker";
import type { NormalizedMarket } from "@alpha/contracts";

// ─── CONFIGURATION ────────────────────────────────
const config = loadConfig();
const circuitBreaker = new CircuitBreaker({
  maxConsecutiveFailures: 5,
  maxMalformedRate: 10,
  maxSustainedLatencyMs: 800,
});

// ─── DEDUPLICATION SUPPRESSION ────────────────────────────────
const seenEvents = new Set<string>();

function shouldSuppress(event: NormalizedMarket): boolean {
  const key = `${event.eventKey}_${event.price}_${Math.floor(event.timestamp / 60000)}`; // 1-minute bucket
  return seenEvents.has(key);
}

function markSeen(event: NormalizedMarket): void {
  const key = `${event.eventKey}_${event.price}_${Math.floor(event.timestamp / 60000)}`;
  seenEvents.add(key);
}

// ─── CONNECTION MANAGEMENT ────────────────────────────────────────
let ws: any = null;
let reconnectAttempts = 0;
let malformedCount = 0;

function scheduleReconnect() {
  if (reconnectAttempts >= 10) {
    console.error("[kalshi] max reconnect attempts reached");
    process.exit(1);
  }

  const delay = Math.min(1000 * 2 ** reconnectAttempts, 30000);
  reconnectAttempts++;

  console.log(`[kalshi] reconnecting in ${delay}ms (attempt ${reconnectAttempts})`);
  setTimeout(connect, delay);
}

function subscribeToTickers() {
  if (!ws || !config.tickers || config.tickers.length === 0) {
    console.log("[kalshi] no tickers configured");
    return;
  }

  const subscribeMsg = {
    id: 1,
    cmd: "subscribe",
    params: {
      channels: ["ticker"],
      market_tickers: config.tickers,
    },
  };

  ws.send(JSON.stringify(subscribeMsg));
  console.log(`[kalshi] subscribed to tickers: ${config.tickers.join(", ")}`);
}

// ─── START ────────────────────────────────────────────────
export async function connect() {
  try {
    const WebSocket = await import("ws");
    ws = new WebSocket.default(config.env === "demo"
      ? "wss://external-api-ws.demo.kalshi.co/trade-api/ws/v2"
      : "wss://external-api-ws.kalshi.com/trade-api/ws/v2");

    const privateKey = require("fs").readFileSync(config.privateKeyPath, "utf8");
    const headers = createWsHeaders(privateKey, config.apiKeyId);

    ws.on("open", () => {
      console.log("[kalshi] WebSocket connected");
      circuitBreaker.processEvent(true);
      subscribeToTickers();
    });

    ws.on("message", async (data) => {
      try {
        const raw = JSON.parse(data.toString());
        if (!shouldSuppress(raw)) {
          const market = normalizeKalshiTicker(raw);
          await redis.publish("market:raw", JSON.stringify(market));
          console.log(
            `[kalshi] → ${market.eventKey} p=${market.price.toFixed(3)} liq=${market.liquidity}`
          );
        }
      } catch (err) {
        console.error("[kalshi] malformed message:", err);
        malformedCount++;
        circuitBreaker.processEvent(false, true); // malformed=true
      }
    });

    ws.on("close", () => {
      console.log("[kalshi] WebSocket closed");
      circuitBreaker.processEvent(false);
      scheduleReconnect();
    });

    ws.on("error", (err) => {
      console.error("[kalshi] WebSocket error:", err);
      circuitBreaker.processEvent(false);
    });

    ws.on("ping", (data) => {
      ws.pong(data);
    });

  } catch (err) {
    console.error("[kalshi] connection failed:", err);
    circuitBreaker.processEvent(false);
    scheduleReconnect();
  }
}
