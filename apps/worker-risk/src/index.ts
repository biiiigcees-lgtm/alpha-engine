import { redis, redisSub } from "@alpha/redis/client";
import type { Opportunity, ExecutionIntent } from "@alpha/contracts";

// ─── RISK CONSTANTS ──────────────────────────────────────────
const MAX_EVENT_EXPOSURE = 0.05;   // 5%
const MAX_TOTAL_EXPOSURE = 0.25;   // 25%
const DEFAULT_BANKROLL = 10000;

// ─── POSITION SIZING ──────────────────────────────────────────
function sizePosition(opportunity: Opportunity, bankroll: number = DEFAULT_BANKROLL): number {
  const liquidityFactor = Math.min(opportunity.liquidity / 10000, 1);
  const rawSize = bankroll * opportunity.edge * opportunity.confidence * liquidityFactor;

  // Cap at max event exposure
  const maxEventSize = bankroll * MAX_EVENT_EXPOSURE;
  return Math.min(rawSize, maxEventSize);
}

// ─── EXPOSURE TRACKING ────────────────────────────────────────
const eventExposure: Map<string, number> = new Map();
let totalExposure = 0;

function checkRisk(opportunity: Opportunity, size: number): boolean {
  const currentEventExposure = eventExposure.get(opportunity.eventKey) || 0;
  const bankroll = DEFAULT_BANKROLL;

  if (currentEventExposure + size > bankroll * MAX_EVENT_EXPOSURE) {
    return false;
  }

  if (totalExposure + size > bankroll * MAX_TOTAL_EXPOSURE) {
    return false;
  }

  return true;
}

function recordExposure(opportunity: Opportunity, size: number) {
  const current = eventExposure.get(opportunity.eventKey) || 0;
  eventExposure.set(opportunity.eventKey, current + size);
  totalExposure += size;
}

async function start() {
  await redis.connect();
  await redisSub.connect();
  await redisSub.subscribe("opportunity:new");

  console.log("[risk] worker started — listening on opportunity:new");

  redisSub.on("message", async (channel, message) => {
    if (channel !== "opportunity:new") return;

    const opportunity: Opportunity = JSON.parse(message);
    const size = sizePosition(opportunity);

    if (size <= 0) return;

    if (!checkRisk(opportunity, size)) {
      console.log(`[risk] ✗ REJECTED ${opportunity.eventKey} — risk limit exceeded`);
      return;
    }

    recordExposure(opportunity, size);

    const execution: ExecutionIntent = {
      opportunityId: opportunity.id,
      size: Math.round(size * 100) / 100,
      mode: "paper",
      venue: "simulated",
    };

    const payload = JSON.stringify(execution);
    await redis.publish("execution:paper", payload);

    console.log(
      `[risk] → PAPER EXECUTE ${opportunity.eventKey} size=$${execution.size} edge=${(opportunity.edge * 100).toFixed(1)}%`
    );
  });
}

start().catch((err) => {
  console.error("[risk] fatal:", err);
  process.exit(1);
});
