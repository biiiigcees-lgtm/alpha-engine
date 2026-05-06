# Alpha Engine - Production Deployment Guide

## Overview
Alpha Engine is a real-time trading intelligence system that ingests live market data from Kalshi, computes trading signals, and manages risk for automated trading opportunities.

## Production Architecture

### Components
- **worker-ingest**: Real-time Kalshi WebSocket ingestion with circuit breaker
- **worker-signal**: Signal computation and opportunity ranking
- **worker-risk**: Risk management and position sizing
- **api**: WebSocket API for real-time data streaming
- **web**: Next.js dashboard for monitoring and execution
- **redis**: Message broker and data store

### Data Flow
```
Kalshi WebSocket → worker-ingest → market:raw → worker-signal → opportunity:new → worker-risk → execution:paper → api → web
```

## Quick Start

### Prerequisites
1. Docker and Docker Compose installed
2. Kalshi API credentials
3. Private key file (PEM format)

### Setup
```bash
# 1. Clone repository
git clone <repository-url>
cd alpha-engine

# 2. Create secrets directory
mkdir -p secrets

# 3. Add Kalshi private key
cp /path/to/your/private_key.pem secrets/kalshi_private_key.pem

# 4. Set environment variables
export KALSHI_API_KEY_ID="7ddba251-9227-4f35-aa92-5784871edf52"
export KALSHI_TICKERS="KXHIGHNY-23NOV07-B54,KXETH4000-23NOV07-B54,KXBTC75000-23NOV07-B54"

# 5. Deploy production
./scripts/deploy-prod.sh
```

### Access
- **Web Dashboard**: http://localhost:3000
- **API WebSocket**: ws://localhost:8080
- **Redis**: localhost:6379

## Configuration

### Environment Variables
| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `KALSHI_API_KEY_ID` | Kalshi API key ID | Yes | — |
| `KALSHI_PRIVATE_KEY_PATH` | Path to PEM private key | Yes | — |
| `KALSHI_ENV` | Environment (demo/prod) | No | prod |
| `KALSHI_TICKERS` | Comma-separated market tickers | Yes | — |
| `REDIS_URL` | Redis connection string | No | redis://localhost:6379 |
| `LOG_LEVEL` | Logging level | No | info |

### Kalshi Market Tickers
Configure specific markets to monitor:
```bash
KALSHI_TICKERS="KXHIGHNY-23NOV07-B54,KXETH4000-23NOV07-B54,KXBTC75000-23NOV07-B54"
```

## Operations

### Deployment
```bash
# Deploy production
./scripts/deploy-prod.sh

# Monitor system health
./scripts/monitor-prod.sh

# View logs
docker-compose -f docker-compose.prod.yml logs -f

# Restart specific service
docker-compose -f docker-compose.prod.yml restart worker-ingest

# Stop all services
docker-compose -f docker-compose.prod.yml down
```

### Health Checks
All services include health checks:
- **worker-ingest**: Redis connection + Kalshi WebSocket monitoring
- **worker-signal**: Redis connection + signal queue monitoring
- **worker-risk**: Redis connection + risk queue monitoring
- **api**: HTTP health endpoint + WebSocket monitoring
- **web**: HTTP health endpoint

### Monitoring
```bash
# Real-time monitoring
./scripts/monitor-prod.sh

# Check specific service logs
docker-compose -f docker-compose.prod.yml logs -f worker-ingest

# Monitor Redis queues
docker-compose -f docker-compose.prod.yml exec redis redis-cli xlen market:raw
```

## Circuit Breaker & Resilience

### Circuit Breaker Triggers
- 5 consecutive WebSocket failures
- >10% malformed message rate
- >800ms sustained latency

### Degraded Mode
- Automatic switch to REST polling
- Reduced confidence weighting
- Continued operation with limited data

### Recovery
- Automatic return to WebSocket when conditions improve
- Configurable retry intervals with exponential backoff

## Security

### API Authentication
- RSA-PSS signed headers for Kalshi API
- Private key stored securely in container
- No credentials in environment variables

### Network Security
- Internal service communication via Docker network
- Only web and API exposed externally
- Redis not accessible from outside network

## Troubleshooting

### Common Issues

#### WebSocket Connection Failed
```bash
# Check Kalshi credentials
docker-compose -f docker-compose.prod.yml logs worker-ingest

# Verify private key format
openssl rsa -in secrets/kalshi_private_key.pem -check -noout

# Test network connectivity
curl -I https://kalshi.com
```

#### High Memory Usage
```bash
# Check Redis memory
docker-compose -f docker-compose.prod.yml exec redis redis-cli info memory

# Clear old data
docker-compose -f docker-compose.prod.yml exec redis redis-cli flushall
```

#### Service Not Starting
```bash
# Check service logs
docker-compose -f docker-compose.prod.yml logs [service-name]

# Restart service
docker-compose -f docker-compose.prod.yml restart [service-name]

# Rebuild and redeploy
./scripts/deploy-prod.sh
```

### Performance Tuning

#### Redis Optimization
```bash
# Monitor Redis performance
docker-compose -f docker-compose.prod.yml exec redis redis-cli info stats

# Adjust memory limits in docker-compose.prod.yml
```

#### WebSocket Optimization
- Adjust ticker subscriptions based on volume
- Monitor connection stability
- Tune circuit breaker thresholds

## Maintenance

### Updates
```bash
# Update to latest version
git pull origin main
./scripts/deploy-prod.sh
```

### Backup
```bash
# Backup Redis data
docker-compose -f docker-compose.prod.yml exec redis redis-cli BGSAVE

# Copy backup file
docker cp $(docker-compose -f docker-compose.prod.yml ps -q redis):/data/dump.rdb ./backup/
```

### Scaling
```bash
# Scale specific services
docker-compose -f docker-compose.prod.yml up -d --scale worker-signal=2
```

## Support

### Logs Collection
```bash
# Collect all logs for support
./scripts/monitor-prod.sh > support-logs.txt
```

### Performance Metrics
Monitor these key metrics:
- WebSocket connection uptime
- Message processing latency
- Queue lengths (market:raw, opportunity:new, execution:paper)
- Signal generation frequency
- Risk assessment performance

## API Documentation

### WebSocket Endpoints
- **Connect**: `ws://localhost:8080`
- **Opportunities**: Real-time trading opportunities
- **Executions**: Paper trade confirmations

### Message Format
```typescript
interface Opportunity {
  id: string;
  eventKey: string;
  edge: number;
  confidence: number;
  liquidity: number;
  timestamp: number;
}
```

## License
© 2026 Alpha Engine. All rights reserved.
