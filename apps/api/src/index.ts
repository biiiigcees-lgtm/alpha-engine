import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "http";
import { redis, redisSub } from "@alpha/redis/client";
import type { Opportunity, EngineOutput, EngineMode } from "@alpha/contracts";

const PORT = parseInt(process.env.API_PORT || "8080", 10);

// ─── OPPORTUNITY STATE ────────────────────────────────────────
const topOpportunities: Opportunity[] = [];
let engineMode: EngineMode = "signal-only";

function updateTopOpportunities(opp: Opportunity) {
  // Replace if same eventKey exists, else add
  const idx = topOpportunities.findIndex((o) => o.eventKey === opp.eventKey);
  if (idx >= 0) {
    topOpportunities[idx] = opp;
  } else {
    topOpportunities.push(opp);
  }

  // Re-rank and keep top 3
  topOpportunities.sort(
    (a, b) => b.edge * b.confidence * b.liquidity - a.edge * a.confidence * a.liquidity
  );
  topOpportunities.length = Math.min(topOpportunities.length, 3);

  // Prune stale opportunities (>5s old)
  const now = Date.now();
  const fresh = topOpportunities.filter((o) => now - o.timestamp < 5000);
  topOpportunities.length = 0;
  topOpportunities.push(...fresh);
}

function getEngineOutput(): EngineOutput {
  return {
    topOpportunities: [...topOpportunities],
    mode: engineMode,
  };
}

// ─── HTTP + WEBSOCKET SERVER ──────────────────────────────────
// NOTE: HTTP is intentional for local dev. TLS is terminated at Railway proxy in production.
const server = createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", mode: engineMode, opportunities: topOpportunities.length }));
    return;
  }

  if (req.url === "/output") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(getEngineOutput()));
    return;
  }

  res.writeHead(404);
  res.end("not found");
});

const wss = new WebSocketServer({ server });

wss.on("connection", (ws) => {
  console.log("[api] client connected");

  // Send current state on connect
  ws.send(JSON.stringify({ type: "init", data: getEngineOutput() }));

  ws.on("close", () => {
    console.log("[api] client disconnected");
  });
});

function broadcast(data: unknown) {
  const payload = JSON.stringify(data);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

// ─── REDIS SUBSCRIPTION ───────────────────────────────────────
async function start() {
  await redis.connect();
  await redisSub.connect();
  await redisSub.subscribe("opportunity:new", "execution:paper");

  console.log(`[api] listening on port ${PORT}`);

  redisSub.on("message", (channel, message) => {
    if (channel === "opportunity:new") {
      const opp: Opportunity = JSON.parse(message);
      updateTopOpportunities(opp);
      broadcast({ type: "opportunity", data: opp });
    }

    if (channel === "execution:paper") {
      broadcast({ type: "execution", data: JSON.parse(message) });
    }
  });

  server.listen(PORT);
}

start().catch((err) => {
  console.error("[api] fatal:", err);
  process.exit(1);
});
