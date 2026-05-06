#!/bin/bash
set -e

echo "━━━ ALPHA ENGINE ━━━"
echo ""

# Start Redis if not running
if ! redis-cli ping > /dev/null 2>&1; then
  echo "[dev] starting local redis..."
  docker compose -f infra/docker/docker-compose.yml up -d 2>/dev/null || {
    echo "[dev] WARNING: redis not available. Start manually or set REDIS_URL."
  }
  sleep 1
fi

echo "[dev] installing dependencies..."
pnpm install

echo "[dev] starting workers..."
echo ""

# Start all services in background
pnpm --filter @alpha/worker-ingest dev &
INGEST_PID=$!

pnpm --filter @alpha/worker-signal dev &
SIGNAL_PID=$!

pnpm --filter @alpha/worker-risk dev &
RISK_PID=$!

pnpm --filter @alpha/api dev &
API_PID=$!

pnpm --filter @alpha/web dev &
WEB_PID=$!

echo ""
echo "━━━ SERVICES RUNNING ━━━"
echo "  ingest  → PID $INGEST_PID"
echo "  signal  → PID $SIGNAL_PID"
echo "  risk    → PID $RISK_PID"
echo "  api     → PID $API_PID (ws://localhost:8080)"
echo "  web     → PID $WEB_PID (http://localhost:3000)"
echo ""
echo "Press Ctrl+C to stop all"

# Wait for any process to exit
wait -n 2>/dev/null || wait

# Cleanup on exit
trap "kill $INGEST_PID $SIGNAL_PID $RISK_PID $API_PID $WEB_PID 2>/dev/null; exit" INT TERM
