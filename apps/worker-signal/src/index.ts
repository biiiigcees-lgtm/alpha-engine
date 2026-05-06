import { redis, redisSub } from "@alpha/redis/client";
import { computeSignal, computeCrossMarketSignal, rankOpportunities } from "@alpha/core/signal";
import type { NormalizedMarket, Opportunity } from "@alpha/contracts";

// Hot store: latest markets per eventKey
const marketBuffer: Map<string, NormalizedMarket[]> = new Map();
const BUFFER_TTL_MS = 5000;

async function start() {
  await redis.connect();
  await redisSub.connect();
  await redisSub.subscribe("market:raw");

  console.log("[signal] worker started — listening on market:raw");

  redisSub.on("message", async (channel, message) => {
    if (channel !== "market:raw") return;

    const market: NormalizedMarket = JSON.parse(message);

    // Buffer markets by eventKey for cross-market matching
    const existing = marketBuffer.get(market.eventKey) || [];
    existing.push(market);
    // Prune stale entries
    const now = Date.now();
    const fresh = existing.filter((m) => now - m.timestamp < BUFFER_TTL_MS);
    marketBuffer.set(market.eventKey, fresh);

    // Single-market signal (pipeline validation)
    const singleSignal = computeSignal(market);
    if (singleSignal) {
      await publishOpportunity(singleSignal);
    }

    // Cross-market signal when we have 2+ markets for same eventKey
    if (fresh.length >= 2) {
      const crossSignals = computeCrossMarketSignal(fresh);
      for (const opp of crossSignals) {
        await publishOpportunity(opp);
      }
    }
  });
}

async function publishOpportunity(opp: Opportunity) {
  const payload = JSON.stringify(opp);
  await redis.publish("opportunity:new", payload);
  console.log(
    `[signal] → ${opp.type} ${opp.eventKey} edge=${(opp.edge * 100).toFixed(1)}% conf=${opp.confidence.toFixed(2)}`
  );
}

start().catch((err) => {
  console.error("[signal] fatal:", err);
  process.exit(1);
});
