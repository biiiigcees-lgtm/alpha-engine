import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

const baseOpts = {
  maxRetriesPerRequest: 3,
  retryStrategy(times: number) {
    const delay = Math.min(times * 200, 5000);
    return delay;
  },
  lazyConnect: true,
};

// General-purpose client (publish, get, set, etc.)
export const redis = new Redis(REDIS_URL, baseOpts);

// Subscriber client (dedicated connection — subscribe mode blocks publish)
export const redisSub = new Redis(REDIS_URL, baseOpts);

redis.on("error", (err) => {
  console.error("[redis] connection error:", err.message);
});

redisSub.on("error", (err) => {
  console.error("[redis:sub] connection error:", err.message);
});

redis.on("connect", () => {
  console.log("[redis] connected to", REDIS_URL.replace(/\/\/.*@/, "//***@"));
});

redisSub.on("connect", () => {
  console.log("[redis:sub] connected");
});

export { REDIS_URL };
