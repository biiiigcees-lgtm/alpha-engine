#!/bin/bash

# Production Monitoring Script
# Usage: ./scripts/monitor-prod.sh

set -e

echo "📊 Alpha Engine Production Monitoring"
echo "=================================="

# Check if production is running
if ! docker-compose -f docker-compose.prod.yml ps -q | grep -q .; then
    echo "❌ Production services are not running"
    echo "Run: ./scripts/deploy-prod.sh"
    exit 1
fi

# Service status
echo ""
echo "🔄 Service Status:"
docker-compose -f docker-compose.prod.yml ps

# Health checks
echo ""
echo "🔍 Health Checks:"

services=("worker-ingest" "worker-signal" "worker-risk" "api" "web")

for service in "${services[@]}"; do
    echo -n "  $service: "
    
    case $service in
        "api")
            if curl -f http://localhost:8080/health >/dev/null 2>&1; then
                echo "✅ Healthy"
            else
                echo "❌ Unhealthy"
            fi
            ;;
        "web")
            if curl -f http://localhost:3000/health >/dev/null 2>&1; then
                echo "✅ Healthy"
            else
                echo "❌ Unhealthy"
            fi
            ;;
        *)
            if docker-compose -f docker-compose.prod.yml exec -T $service node healthcheck.js $service >/dev/null 2>&1; then
                echo "✅ Healthy"
            else
                echo "❌ Unhealthy"
            fi
            ;;
    esac
done

# Redis status
echo ""
echo "📈 Redis Metrics:"
if docker-compose -f docker-compose.prod.yml exec -T redis redis-cli ping | grep -q PONG; then
    echo "  Connection: ✅ Connected"
    
    # Get Redis info
    redis_info=$(docker-compose -f docker-compose.prod.yml exec -T redis redis-cli info memory | grep used_memory_human | cut -d: -f2 | tr -d '\r')
    echo "  Memory Usage: $redis_info"
    
    # Get queue lengths
    market_raw=$(docker-compose -f docker-compose.prod.yml exec -T redis redis-cli xlen market:raw 2>/dev/null || echo "0")
    opportunity_new=$(docker-compose -f docker-compose.prod.yml exec -T redis redis-cli xlen opportunity:new 2>/dev/null || echo "0")
    execution_paper=$(docker-compose -f docker-compose.prod.yml exec -T redis redis-cli xlen execution:paper 2>/dev/null || echo "0")
    
    echo "  Queue Lengths:"
    echo "    market:raw: $market_raw"
    echo "    opportunity:new: $opportunity_new"
    echo "    execution:paper: $execution_paper"
else
    echo "  Connection: ❌ Disconnected"
fi

# Recent logs (last 20 lines)
echo ""
echo "📋 Recent Logs (Last 20 lines per service):"
for service in "${services[@]}"; do
    echo ""
    echo "  $service:"
    docker-compose -f docker-compose.prod.yml logs --tail=20 $service | sed 's/^/    /'
done

# System resources
echo ""
echo "💻 System Resources:"
echo "  CPU Usage:"
    top -l 1 | grep "CPU usage" | sed 's/^/    /'
echo "  Memory Usage:"
    vm_stat | grep "Pages free" | sed 's/^/    /'
echo "  Disk Usage:"
    df -h / | tail -1 | sed 's/^/    /'

# Network connections
echo ""
echo "🌐 Network Connections:"
echo "  Port 3000 (Web):"
    lsof -i :3000 2>/dev/null | grep LISTEN | sed 's/^/    /' || echo "    No connections"
echo "  Port 8080 (API):"
    lsof -i :8080 2>/dev/null | grep LISTEN | sed 's/^/    /' || echo "    No connections"
echo "  Port 6379 (Redis):"
    lsof -i :6379 2>/dev/null | grep LISTEN | sed 's/^/    /' || echo "    No connections"

echo ""
echo "🔧 Management Commands:"
echo "  View logs:     docker-compose -f docker-compose.prod.yml logs -f [service]"
echo "  Restart:       docker-compose -f docker-compose.prod.yml restart [service]"
echo "  Stop all:      docker-compose -f docker-compose.prod.yml down"
echo "  Update:        ./scripts/deploy-prod.sh"
echo ""
echo "📊 Full monitoring dashboard available at: http://localhost:3000"
