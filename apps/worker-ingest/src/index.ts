import { redis } from "@alpha/redis/client";
import { computeSignal } from "@alpha/core/signal";
import type { NormalizedMarket } from "@alpha/contracts";

// ─── KALSHI INGESTION ONLY ────────────────────────────────────────
async function start() {
  await redis.connect();
  console.log("[ingest] worker started — Kalshi real-time data only");

  console.log("[ingest] Kalshi mode enabled");
  const { connect } = await import("./kalshi");
  await connect();
}

start().catch((err) => {
  console.error("[ingest] fatal:", err);
  process.exit(1);
});
