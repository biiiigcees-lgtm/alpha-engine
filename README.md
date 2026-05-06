# Alpha Engine — Real-Time Trading Intelligence System

Build a TypeScript monorepo alpha engine that converts real-time prediction market data into ranked, paper-executable trading opportunities via a strict signal pipeline: ingest → normalize → signal → rank → simulate → stream → render.

## Architecture

### Monorepo Structure
```
alpha-engine/
├── apps/
│   ├── web/                 # Next.js thin UI (TOP TRADE / EARLY SIGNAL / PAPER EXECUTE only)
│   ├── api/                 # WebSocket server on :8080 + HTTP health/output endpoints
│   ├── worker-ingest/       # Mock/Kalshi market data → Redis `market:raw`
│   ├── worker-signal/       # Consumes `market:raw` → computes edge → publishes `opportunity:new`
│   ├── worker-risk/         # Consumes `opportunity:new` → sizes positions → publishes `execution:paper`
├── packages/
│   ├── contracts/           # System truth types (NormalizedMarket, Opportunity, ExecutionIntent, EngineOutput)
│   ├── redis/              # Shared Redis client (dual: `redis` for publish, `redisSub` for subscribe)
│   ├── core/               # Signal logic (edge detection, filters, ranking, TOP 3)
│   └── utils/              # Hashing, time, ID generation
├── infra/
│   └── docker/           # Local Redis on :6379
└── scripts/
    └── dev.sh              # Boots full system
```

### Redis Channels
- `market:raw` — Ingestion → Signal worker
- `opportunity:new` — Signal → Risk worker + API
- `execution:paper` — Risk worker → API

### Key Constants (STRICT MODE)
- **MIN_EDGE** = 1.2%
- **MIN_MISPRICING** = 6%
- **MIN_LIQUIDITY** = 1000
- **MAX_STALENESS** = 800ms
- **MAX_EVENT_EXPOSURE** = 5%
- **MAX_TOTAL_EXPOSURE** = 25%
- **TOP_3** constraint — Always rank top 3 opportunities

### Development
```bash
# Start Redis (if not running)
docker compose -f infra/docker/docker-compose.yml up -d

# Start all services
bash scripts/dev.sh
```

### Quick Start
```bash
# Kalshi real-time ingestion (requires API keys)
KALSHI_API_KEY_ID=7ddba251-9227-4f35-aa92-5784871edf52 KALSHI_PRIVATE_KEY_PATH=/path/to/key.pem KALSHI_TICKERS=KXHIGHNY-23NOV07-B54,KXETH4000-23NOV07-B54 pnpm --filter @alpha/worker-ingest dev
```

## Contract Types
```typescript
export type NormalizedMarket = {
  id: string;
  platform: Platform;
  eventKey: string;
  outcome: "YES" | "NO";
  price: number;
  impliedProbability: number;
  liquidity: number;
  timestamp: number;
};

export type Opportunity = {
  id: string;
  eventKey: string;
  type: "arb" | "mispricing" | "pre-signal";
  edge: number;
  confidence: number;
  liquidity: number;
  markets: string[];
  timestamp: number;
};

export type ExecutionIntent = {
  opportunityId: string;
  size: number;
  mode: "paper";
  venue: "simulated";
};

export type EngineOutput = {
  topOpportunities: Opportunity[]; // MAX 3
  mode: "signal-only" | "pre-signal" | "safe";
};
```

## Usage

1. **Start Redis**: `docker compose -f infra/docker/docker-compose.yml up -d`
2. **Start Kalshi**: `KALSHI_API_KEY_ID=7ddba251-9227-4f35-aa92-5784871edf52 KALSHI_PRIVATE_KEY_PATH=/path/to/key.pem KALSHI_TICKERS=KXHIGHNY-23NOV07-B54,KXETH4000-23NOV07-B54 pnpm --filter @alpha/worker-ingest dev`

## System Status

- ✅ Kalshi real-time ingestion: Connects to live WebSocket feed, normalizes market data
- ✅ Signal engine: Computes edge, filters (min 1.2% edge, 6% mispricing, 1000 liquidity, 800ms staleness), ranks top 3
- ✅ Risk worker: Sizes positions (5% event exposure, 25% total), publishes paper executions
- ✅ API server: WebSocket on :8080, broadcasts opportunities/execution logs
- ✅ Web UI: Next.js on :3000, renders top trades, early signals, paper execute button

## Next Steps

1. **Phase 9**: Replace mock ingestion with real Kalshi WebSocket feed
   - ✅ Add Kalshi types to contracts package
   - ✅ Build Kalshi auth module (RSA-PSS signing) 
   - ✅ Build Kalshi normalizer (ticker → NormalizedMarket)
   - ✅ Build Kalshi WebSocket adapter with reconnection, deduplication, circuit breaker
   - ✅ Build Kalshi REST fallback adapter for degraded mode
   - ✅ Refactor worker-ingest entry point (mock|kalshi|both modes)
   - ✅ Add ws dependency to worker-ingest package
   - ✅ Update documentation with environment variables and usage

## Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|--------|
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` | Yes |
| `KALSHI_API_KEY_ID` | Kalshi API key ID | — | Yes |
| `KALSHI_PRIVATE_KEY_PATH` | Path to PEM private key | — | Yes |
| `KALSHI_ENV` | Environment | `demo` | No |
| `KALSHI_TICKERS` | Comma-separated tickers | — | Yes |
| `PORT_API` | API WebSocket port | `8080` | No |
| `PORT_WEB` | Web UI port | `3000` | No |
| `PORT_REDIS` | Redis port | `6379` | No |

## Success Criteria

- ✅ Kalshi real-time ingestion connects to live WebSocket, normalizes data, publishes to `market:raw`
- ✅ Signal worker processes Kalshi data unchanged (no modifications needed)
- ✅ Circuit breaker monitors failures, triggers degraded mode, switches to REST polling
- ✅ REST fallback polls markets when WebSocket unavailable
- ✅ No duplicate events reach signal engine (1-minute bucket deduplication)
- ✅ Full end-to-end pipeline: `ingest → signal → risk → API → UI`

## Kalshi Integration Details

### WebSocket API
- **Endpoints**: Demo: `wss://external-api-ws.demo.kalshi.co/trade-api/ws/v2`, Prod: `wss://external-api-ws.kalshi.com/trade-api/ws/v2`
- **Authentication**: RSA-PSS signed headers (`KALSHI-ACCESS-KEY`, `KALSHI-ACCESS-SIGNATURE`, `KALSHI-ACCESS-TIMESTAMP`)
- **Subscription**: `{id: 1, cmd: "subscribe", params: {channels: ["ticker"]}}`
- **Message Format**: `{type: "ticker", msg: {market_ticker, yes_bid_dollars, yes_ask_dollars, last_price_dollars}}`

### Normalization Logic
- **Event Key**: `KXHIGHNY-23NOV07-B54` → `KXHIGHNY_23NOV07_B54`
- **Price Mapping**: `yes_bid_dollars` → `impliedProbability` (÷ 1.0)
- **Deduplication**: 1-minute timestamp buckets prevent duplicate events

### Circuit Breaker
- **Triggers**: 5 consecutive failures, >10% malformed rate, >800ms sustained latency
- **Degraded Mode**: Switches to REST polling, reduces confidence weighting
- **Recovery**: Returns to WebSocket when conditions improve

### REST Fallback
- **Endpoint**: `/markets?series_ticker={ticker}&status=open`
- **Polling**: Every 5 seconds when WebSocket degraded
- **Normalization**: Same logic as WebSocket (mid-price calculation)

### Development Workflow

1. **Production**: Use Kalshi credentials for real-time market data
2. **Testing**: Configure specific tickers and monitor real-time feed

## Quick Start Commands

```bash
# Start Kalshi real-time ingestion (requires API keys)
KALSHI_API_KEY_ID=7ddba251-9227-4f35-aa92-5784871edf52 KALSHI_PRIVATE_KEY_PATH=/path/to/key.pem KALSHI_TICKERS=KXHIGHNY-23NOV07-B54,KXETH4000-23NOV07-B54 pnpm --filter @alpha/worker-ingest dev
