import type { NormalizedMarket, Opportunity, OpportunityType } from "@alpha/contracts";

// ─── FILTER CONSTANTS (STRICT MODE) ──────────────────────────
export const MIN_EDGE = 0.012;        // 1.2%
export const MIN_MISPRICING = 0.06;   // 6%
export const MIN_LIQUIDITY = 1000;
export const MAX_STALENESS_MS = 800;

// ─── EDGE COMPUTATION ─────────────────────────────────────────
export function computeEdge(
  a: NormalizedMarket,
  b: NormalizedMarket
): number {
  return Math.abs(a.impliedProbability - b.impliedProbability);
}

// ─── STALENESS CHECK ──────────────────────────────────────────
export function isStale(market: NormalizedMarket, now: number = Date.now()): boolean {
  return now - market.timestamp > MAX_STALENESS_MS;
}

// ─── FILTER PIPELINE ──────────────────────────────────────────
export function passesFilters(market: NormalizedMarket, now: number = Date.now()): boolean {
  if (market.liquidity < MIN_LIQUIDITY) return false;
  if (isStale(market, now)) return false;
  return true;
}

// ─── RANKING ──────────────────────────────────────────────────
export function computeScore(
  edge: number,
  confidence: number,
  liquidity: number,
  freshness: number
): number {
  return edge * confidence * liquidity * freshness;
}

export function freshness(market: NormalizedMarket, now: number = Date.now()): number {
  const age = now - market.timestamp;
  if (age <= 0) return 1;
  if (age >= MAX_STALENESS_MS) return 0;
  return 1 - age / MAX_STALENESS_MS;
}

// ─── TOP 3 CONSTRAINT ────────────────────────────────────────
export function rankOpportunities(opportunities: Opportunity[]): Opportunity[] {
  return opportunities
    .sort((a, b) => (b.edge * b.confidence * b.liquidity) - (a.edge * a.confidence * a.liquidity))
    .slice(0, 3);
}

// ─── SIGNAL COMPUTATION (SINGLE MARKET STUB) ─────────────────
// Full cross-market matching requires grouped markets by eventKey.
// This stub generates signals from a single market for pipeline validation.

let idCounter = 0;

export function computeSignal(market: NormalizedMarket): Opportunity | null {
  if (!passesFilters(market)) return null;

  // Placeholder edge until real cross-market matching is implemented
  const edge = Math.random() * 0.05;

  if (edge < MIN_EDGE) return null;

  const type: OpportunityType = edge >= MIN_MISPRICING ? "mispricing" : "arb";

  return {
    id: `opp_${++idCounter}_${Date.now()}`,
    eventKey: market.eventKey,
    type,
    edge,
    confidence: 0.7,
    liquidity: market.liquidity,
    markets: [market.id],
    timestamp: Date.now(),
  };
}

// ─── CROSS-MARKET EDGE DETECTION ─────────────────────────────
export function computeCrossMarketSignal(
  markets: NormalizedMarket[]
): Opportunity[] {
  const grouped = groupByEventKey(markets);
  const opportunities: Opportunity[] = [];

  for (const [eventKey, group] of Object.entries(grouped)) {
    if (group.length < 2) continue;

    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const a = group[i];
        const b = group[j];

        if (!passesFilters(a) || !passesFilters(b)) continue;

        const edge = computeEdge(a, b);
        if (edge < MIN_EDGE) continue;

        const type: OpportunityType = edge >= MIN_MISPRICING ? "mispricing" : "arb";
        const avgLiquidity = (a.liquidity + b.liquidity) / 2;
        const avgFreshness = (freshness(a) + freshness(b)) / 2;

        opportunities.push({
          id: `opp_${++idCounter}_${Date.now()}`,
          eventKey,
          type,
          edge,
          confidence: avgFreshness,
          liquidity: avgLiquidity,
          markets: [a.id, b.id],
          timestamp: Date.now(),
        });
      }
    }
  }

  return rankOpportunities(opportunities);
}

function groupByEventKey(markets: NormalizedMarket[]): Record<string, NormalizedMarket[]> {
  return markets.reduce<Record<string, NormalizedMarket[]>>((acc, m) => {
    if (!acc[m.eventKey]) acc[m.eventKey] = [];
    acc[m.eventKey].push(m);
    return acc;
  }, {});
}
