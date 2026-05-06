import { redis } from "@alpha/redis/client";
import { generateMockMarket } from "./mock";
import type { NormalizedMarket } from "@alpha/contracts";

function generateMockMarket(): NormalizedMarket {
  const MOCK_ASSETS = [
    { asset: "BTC", condition: "70000", expiry: "2026-06-01" },
    { asset: "BTC", condition: "75000", expiry: "2026-06-01" },
    { asset: "ETH", condition: "4000", expiry: "2026-06-01" },
    { asset: "SP500", condition: "5500", expiry: "2026-06-15" },
  ];

  const PLATFORMS = ["kalshi", "polymarket"];

  const asset = MOCK_ASSETS[Math.floor(Math.random() * MOCK_ASSETS.length)];
  const platform = PLATFORMS[Math.floor(Math.random() * PLATFORMS.length)];
  const price = 0.3 + Math.random() * 0.4; // 0.3–0.7 range
  const eventKey = `${asset.asset}_${asset.condition}_${asset.expiry}`;

  return {
    id: `mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    platform,
    eventKey,
    outcome: Math.random() > 0.5 ? "YES" : "NO",
    price,
    impliedProbability: price,
    liquidity: 500 + Math.floor(Math.random() * 5000),
    timestamp: Date.now(),
  };
}
