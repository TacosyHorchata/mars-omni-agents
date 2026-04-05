import { ProviderName, QuotaState, ProviderConfig } from "../types/index.js";

const WINDOW_MS = 60_000;
const COOLDOWN_BASE_MS = 30_000;
const MAX_COOLDOWN_MS = 300_000;

export class QuotaTracker {
  private state: Map<ProviderName, QuotaState> = new Map();
  private configs: Map<ProviderName, ProviderConfig> = new Map();

  constructor(providers: ProviderConfig[]) {
    for (const p of providers) {
      this.configs.set(p.name, p);
      this.state.set(p.name, {
        provider: p.name,
        requestsInWindow: 0,
        activeRequests: 0,
        windowStart: Date.now(),
        isAvailable: true,
        consecutiveErrors: 0,
      });
    }
  }

  isAvailable(name: ProviderName): boolean {
    const state = this.state.get(name);
    const config = this.configs.get(name);
    if (!state || !config) return false;

    this.maybeResetWindow(state);

    if (state.cooldownUntil && Date.now() < state.cooldownUntil) {
      return false;
    }

    return state.activeRequests < config.maxConcurrent;
  }

  /** Mark a request as started */
  startRequest(name: ProviderName): void {
    const state = this.state.get(name);
    if (!state) return;
    this.maybeResetWindow(state);
    state.activeRequests++;
    state.requestsInWindow++;
  }

  /** Mark a request as completed successfully */
  endRequest(name: ProviderName): void {
    const state = this.state.get(name);
    if (!state) return;
    state.activeRequests = Math.max(0, state.activeRequests - 1);
    state.consecutiveErrors = 0;
  }

  /** Mark a provider as rate-limited with exponential backoff */
  recordRateLimit(name: ProviderName): void {
    const state = this.state.get(name);
    if (!state) return;
    state.activeRequests = Math.max(0, state.activeRequests - 1);
    state.consecutiveErrors++;

    const backoff = Math.min(
      COOLDOWN_BASE_MS * Math.pow(2, state.consecutiveErrors - 1),
      MAX_COOLDOWN_MS
    );
    state.cooldownUntil = Date.now() + backoff;
    state.lastError = "rate_limited";
    state.lastErrorAt = Date.now();
  }

  /** Mark a provider as errored */
  recordError(name: ProviderName, error: string): void {
    const state = this.state.get(name);
    if (!state) return;
    state.activeRequests = Math.max(0, state.activeRequests - 1);
    state.consecutiveErrors++;
    state.lastError = error;
    state.lastErrorAt = Date.now();

    // Brief cooldown on errors too
    if (state.consecutiveErrors >= 3) {
      state.cooldownUntil = Date.now() + COOLDOWN_BASE_MS;
    }
  }

  getAvailableSorted(): ProviderName[] {
    const available: { name: ProviderName; load: number }[] = [];

    for (const [name, config] of this.configs) {
      if (this.isAvailable(name)) {
        const state = this.state.get(name)!;
        const load = state.activeRequests / config.maxConcurrent;
        available.push({ name, load });
      }
    }

    return available.sort((a, b) => a.load - b.load).map((a) => a.name);
  }

  getStatus(): QuotaState[] {
    const result: QuotaState[] = [];
    for (const [name] of this.configs) {
      const state = this.state.get(name)!;
      this.maybeResetWindow(state);
      result.push({ ...state, isAvailable: this.isAvailable(name) });
    }
    return result;
  }

  private maybeResetWindow(state: QuotaState): void {
    if (Date.now() - state.windowStart >= WINDOW_MS) {
      state.requestsInWindow = 0;
      state.windowStart = Date.now();
    }
  }
}
