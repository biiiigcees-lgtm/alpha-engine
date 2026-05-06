#!/bin/bash

# Production Deployment Script
# Usage: ./scripts/deploy-prod.sh

set -e

echo "🚀 Starting Alpha Engine Production Deployment..."

# Check required environment variables
if [ -z "$KALSHI_API_KEY_ID" ]; then
    echo "❌ Error: KALSHI_API_KEY_ID environment variable is required"
    exit 1
fi

if [ -z "$KALSHI_TICKERS" ]; then
    echo "❌ Error: KALSHI_TICKERS environment variable is required"
    exit 1
fi

if [ ! -f "secrets/kalshi_private_key.pem" ]; then
    echo "❌ Error: secrets/kalshi_private_key.pem file is required"
    exit 1
fi

# Create secrets directory if it doesn't exist
mkdir -p secrets

# Validate private key format
if ! openssl rsa -in secrets/kalshi_private_key.pem -check -noout 2>/dev/null; then
    echo "❌ Error: Invalid private key format in secrets/kalshi_private_key.pem"
    exit 1
fi

# Build all services
echo "🔨 Building production containers..."
docker-compose -f docker-compose.prod.yml build --no-cache

# Start services in order
echo "🔄 Starting Redis..."
docker-compose -f docker-compose.prod.yml up -d redis

echo "⏳ Waiting for Redis to be ready..."
sleep 10

echo "🔄 Starting ingestion worker..."
docker-compose -f docker-compose.prod.yml up -d worker-ingest

echo "⏳ Waiting for ingestion to be ready..."
sleep 15

echo "🔄 Starting signal worker..."
docker-compose -f docker-compose.prod.yml up -d worker-signal

echo "⏳ Waiting for signal worker to be ready..."
sleep 10

echo "🔄 Starting risk worker..."
docker-compose -f docker-compose.prod.yml up -d worker-risk

echo "⏳ Waiting for risk worker to be ready..."
sleep 10

echo "🔄 Starting API..."
docker-compose -f docker-compose.prod.yml up -d api

echo "⏳ Waiting for API to be ready..."
sleep 10

echo "🔄 Starting web UI..."
docker-compose -f docker-compose.prod.yml up -d web

# Health checks
echo "🔍 Running health checks..."

# Check Redis
if ! docker-compose -f docker-compose.prod.yml exec redis redis-cli ping | grep -q PONG; then
    echo "❌ Redis health check failed"
    exit 1
fi

# Check API
if ! curl -f http://localhost:8080/health >/dev/null 2>&1; then
    echo "❌ API health check failed"
    exit 1
fi

# Check Web UI
if ! curl -f http://localhost:3000/health >/dev/null 2>&1; then
    echo "❌ Web UI health check failed"
    exit 1
fi

echo "✅ Production deployment successful!"
echo ""
echo "🌐 Services available at:"
echo "   - Web UI: http://localhost:3000"
echo "   - API: http://localhost:8080"
echo "   - Redis: localhost:6379"
echo ""
echo "📊 To monitor logs:"
echo "   docker-compose -f docker-compose.prod.yml logs -f"
echo ""
echo "🛑 To stop services:"
echo "   docker-compose -f docker-compose.prod.yml down"
