import { createHash } from "crypto";

// ─── CIRCUIT BREAKER STATE ────────────────────────────────
export interface CircuitState {
  isDegraded: boolean;
  consecutiveFailures: number;
  malformedEventRate: number;
  lastFailureTime: number;
  lastLatencyMs: number;
}

export interface CircuitBreakerConfig {
  maxConsecutiveFailures: number;
  maxMalformedRate: number; // percentage (0-100)
  maxSustainedLatencyMs: number;
}

export class CircuitBreaker {
  private state: CircuitState = {
    isDegraded: false,
    consecutiveFailures: 0,
    malformedEventRate: 0,
    lastFailureTime: 0,
    lastLatencyMs: 0,
  };

  constructor(private config: CircuitBreakerConfig) {}

  // ─── EVENT PROCESSING ────────────────────────────────────────
  processEvent(success: boolean, malformed: boolean = false, latencyMs: number = 0): void {
    if (success) {
      this.state.consecutiveFailures = 0;
      this.state.malformedEventRate = this.calculateMalformedRate(malformed);
    } else {
      this.state.consecutiveFailures++;
      this.state.lastFailureTime = Date.now();
    }

    this.state.lastLatencyMs = latencyMs;
    this.checkThresholds();
  }

  // ─── THRESHOLD CHECKING ────────────────────────────────────
  private checkThresholds(): void {
    const { maxConsecutiveFailures, maxMalformedRate, maxSustainedLatencyMs } = this.config;

    // Check consecutive failures
    if (this.state.consecutiveFailures >= maxConsecutiveFailures) {
      this.enterDegraded("consecutive failures");
      return;
    }

    // Check malformed event rate (sliding window)
    if (this.state.malformedEventRate >= maxMalformedRate) {
      this.enterDegraded("high malformed rate");
      return;
    }

    // Check sustained latency
    if (this.state.lastLatencyMs > maxSustainedLatencyMs) {
      this.enterDegraded("sustained high latency");
      return;
    }

    // Auto-recovery if conditions improve
    if (this.state.isDegraded && this.shouldRecover()) {
      this.exitDegraded();
    }
  }

  // ─── DEGRADED MODE ────────────────────────────────────────────
  private enterDegraded(reason: string): void {
    if (!this.state.isDegraded) {
      this.state.isDegraded = true;
      console.warn(`[circuit-breaker] ENTERING DEGRADED MODE: ${reason}`);
    }
  }

  private exitDegraded(): void {
    if (this.state.isDegraded) {
      this.state.isDegraded = false;
      console.log("[circuit-breaker] EXITING DEGRADED MODE");
    }
  }

  // ─── RECOVERY LOGIC ────────────────────────────────────────────
  private shouldRecover(): boolean {
    const now = Date.now();
    const timeSinceLastFailure = now - this.state.lastFailureTime;
    const timeSinceLastLatency = now - this.state.lastFailureTime;

    return (
      this.state.consecutiveFailures === 0 &&
      timeSinceLastFailure > 30000 && // 30 seconds since last failure
      timeSinceLastLatency > 30000 && // 30 seconds since last latency issue
      this.state.malformedEventRate < 5 // Malformed rate under 5%
    );
  }

  // ─── MALFORMED RATE CALCULATION ────────────────────────────────
  private calculateMalformedRate(malformed: boolean): number {
    // Simple sliding window approximation
    if (malformed) {
      return Math.min(this.state.malformedEventRate + 10, 100);
    }
    return Math.max(this.state.malformedEventRate - 1, 0);
  }

  // ─── PUBLIC API ────────────────────────────────────────────────
  getState(): CircuitState {
    return { ...this.state };
  }

  isHealthy(): boolean {
    return !this.state.isDegraded;
  }

  getDegradedReason(): string | null {
    if (!this.state.isDegraded) return null;
    
    if (this.state.consecutiveFailures >= this.config.maxConsecutiveFailures) {
      return "consecutive failures";
    }
    if (this.state.malformedEventRate >= this.config.maxMalformedRate) {
      return "high malformed rate";
    }
    if (this.state.lastLatencyMs > this.config.maxSustainedLatencyMs) {
      return "sustained high latency";
    }
    return null;
  }
}
