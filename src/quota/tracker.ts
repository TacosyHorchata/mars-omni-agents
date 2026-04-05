import { ProviderName, QuotaState, ProviderConfig } from "../types/index.js";

const WINDOW_MS = 60_000; // 1-minute sliding window
const COOLDOWN_MS = 30_000; // 30s cooldown after rate-limit error

export class QuotaTracker {
  private state: Map<ProviderName, QuotaState> = new Map();
  private configs: Map<ProviderName, ProviderConfig> = new Map();

  constructor(providers: ProviderConfig[]) {
    for (const p of providers) {
      this.configs.set(p.name, p);
      this.state.set(p.name, {
        provider: p.name,
        requestsUsed: 0,
        tokensUsed: 0,
        windowStart: Date.now(),
        isAvailable: true,
      });
    }
  }

  /** Check if a provider has quota remaining */
  isAvailable(name: ProviderName): boolean {
    const state = this.state.get(name);
    const config = this.configs.get(name);
    if (!state || !config) return false;

    this.maybeResetWindow(state);

    if (state.cooldownUntil && Date.now() < state.cooldownUntil) {
      return false;
    }

    return (
      state.requestsUsed < config.maxRequestsPerMinute &&
      state.tokensUsed < config.maxTokensPerMinute
    );
  }

  /** Record a successful request */
  recordUsage(name: ProviderName, inputTokens: number, outputTokens: number): void {
    const state = this.state.get(name);
    if (!state) return;

    this.maybeResetWindow(state);
    state.requestsUsed++;
    state.tokensUsed += inputTokens + outputTokens;
  }

  /** Mark a provider as rate-limited */
  recordRateLimit(name: ProviderName): void {
    const state = this.state.get(name);
    if (!state) return;

    state.cooldownUntil = Date.now() + COOLDOWN_MS;
    state.lastError = "rate_limited";
    state.lastErrorAt = Date.now();
  }

  /** Mark a provider as errored (non-rate-limit) */
  recordError(name: ProviderName, error: string): void {
    const state = this.state.get(name);
    if (!state) return;

    state.lastError = error;
    state.lastErrorAt = Date.now();
  }

  /** Get all available providers sorted by least usage */
  getAvailableSorted(): ProviderName[] {
    const available: { name: ProviderName; usage: number }[] = [];

    for (const [name] of this.configs) {
      if (this.isAvailable(name)) {
        const state = this.state.get(name)!;
        const config = this.configs.get(name)!;
        const usageRatio = state.requestsUsed / config.maxRequestsPerMinute;
        available.push({ name, usage: usageRatio });
      }
    }

    return available.sort((a, b) => a.usage - b.usage).map((a) => a.name);
  }

  /** Get quota status summary for all providers */
  getStatus(): QuotaState[] {
    const result: QuotaState[] = [];
    for (const [name] of this.configs) {
      const state = this.state.get(name)!;
      this.maybeResetWindow(state);
      result.push({
        ...state,
        isAvailable: this.isAvailable(name),
      });
    }
    return result;
  }

  private maybeResetWindow(state: QuotaState): void {
    if (Date.now() - state.windowStart >= WINDOW_MS) {
      state.requestsUsed = 0;
      state.tokensUsed = 0;
      state.windowStart = Date.now();
    }
  }
}
