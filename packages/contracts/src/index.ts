// ─── SYSTEM TRUTH LAYER ───────────────────────────────────────
// All types defined here are the canonical contracts for the entire system.
// No other package may redefine these types.

export type Platform = "kalshi" | "polymarket" | "sportsbook";

export type NormalizedMarket = {
  id: string;
  platform: Platform;
  eventKey: string;
  side: "BUY" | "SELL";
  outcome: "YES" | "NO";
  price: number;
  size: number;
  impliedProbability: number;
  liquidity: number;
  timestamp: number;
};

export type OpportunityType = "arb" | "mispricing" | "pre-signal";

export type Opportunity = {
  id: string;
  eventKey: string;
  type: OpportunityType;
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

export type EngineMode = "signal-only" | "pre-signal" | "safe";

export type EngineOutput = {
  topOpportunities: Opportunity[]; // MAX 3
  mode: EngineMode;
};

export type OpportunityStatus =
  | "DETECTED"
  | "VALIDATED"
  | "RANKED"
  | "APPROVED"
  | "EXECUTED"
  | "TRACKED";

export type TradeLeg = {
  platform: Platform;
  marketId: string;
  side: "BUY" | "SELL";
  outcome: "YES" | "NO";
  price: number;
  size: number;
};

// ─── KALSHI TYPES ────────────────────────────────────────
export * from "./kalshi";
