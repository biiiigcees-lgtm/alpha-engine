import { createHash } from "crypto";

// ─── EVENT KEY STANDARDIZATION ────────────────────────────────
// Deterministic event key from asset + condition + expiry
export function normalizeEventKey(
  asset: string,
  condition: string,
  expiry: string
): string {
  const raw = `${asset}_${condition}_${expiry}`;
  return createHash("sha256").update(raw).digest("hex").slice(0, 16);
}

// ─── HUMAN-READABLE EVENT KEY ─────────────────────────────────
export function humanEventKey(
  asset: string,
  condition: string,
  expiry: string
): string {
  return `${asset}_${condition}_${expiry}`;
}

// ─── TIMESTAMP HELPERS ────────────────────────────────────────
export function nowMs(): number {
  return Date.now();
}

export function ageMs(timestamp: number): number {
  return Date.now() - timestamp;
}

// ─── ID GENERATION ────────────────────────────────────────────
let counter = 0;
export function generateId(prefix: string = "id"): string {
  return `${prefix}_${++counter}_${Date.now()}`;
}
