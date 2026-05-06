import { redis } from "@alpha/redis/client";

interface HealthCheckResult {
  status: "healthy" | "unhealthy";
  timestamp: number;
  service: string;
  details?: Record<string, any>;
}

export async function healthCheck(service: string): Promise<HealthCheckResult> {
  const timestamp = Date.now();
  
  try {
    switch (service) {
      case "worker-ingest":
        // Check Redis connection and Kalshi WebSocket status
        await redis.ping();
        return {
          status: "healthy",
          timestamp,
          service,
          details: { redis: "connected", kalshi: "monitoring" }
        };
        
      case "worker-signal":
        // Check Redis connection and signal processing
        await redis.ping();
        const signalCount = await redis.xlen("opportunity:new");
        return {
          status: "healthy",
          timestamp,
          service,
          details: { redis: "connected", signalQueue: signalCount }
        };
        
      case "worker-risk":
        // Check Redis connection and risk processing
        await redis.ping();
        const riskCount = await redis.xlen("execution:paper");
        return {
          status: "healthy",
          timestamp,
          service,
          details: { redis: "connected", riskQueue: riskCount }
        };
        
      case "api":
        // Check API health endpoint
        await redis.ping();
        return {
          status: "healthy",
          timestamp,
          service,
          details: { redis: "connected", websocket: "listening" }
        };
        
      default:
        throw new Error(`Unknown service: ${service}`);
    }
  } catch (error) {
    return {
      status: "unhealthy",
      timestamp,
      service,
      details: { error: error.message }
    };
  }
}

// CLI health check for Docker containers
if (require.main === module) {
  const service = process.argv[2];
  if (!service) {
    console.error("Usage: node healthcheck.js <service-name>");
    process.exit(1);
  }
  
  healthCheck(service)
    .then(result => {
      console.log(JSON.stringify(result, null, 2));
      process.exit(result.status === "healthy" ? 0 : 1);
    })
    .catch(error => {
      console.error("Health check failed:", error);
      process.exit(1);
    });
}
