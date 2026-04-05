import {
  Provider,
  ProviderName,
  CompletionRequest,
  CompletionResponse,
  ProviderConfig,
  RoutingStrategy,
} from "../types/index.js";
import { QuotaTracker } from "../quota/tracker.js";
import { createProvider } from "../providers/index.js";

export class Router {
  private providers: Map<ProviderName, Provider> = new Map();
  private tracker: QuotaTracker;
  private strategy: RoutingStrategy;
  private roundRobinIndex = 0;

  constructor(configs: ProviderConfig[], strategy: RoutingStrategy) {
    this.strategy = strategy;
    this.tracker = new QuotaTracker(configs);

    for (const config of configs) {
      if (config.enabled) {
        this.providers.set(config.name, createProvider(config));
      }
    }
  }

  /** Route a completion request to the best available provider */
  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    const order = this.getProviderOrder(request);

    if (order.length === 0) {
      throw new Error(
        "No providers available. All providers are either rate-limited or misconfigured."
      );
    }

    let lastError: Error | undefined;

    for (const name of order) {
      const provider = this.providers.get(name);
      if (!provider) continue;

      try {
        const response = await provider.complete(request);
        this.tracker.recordUsage(name, response.tokensUsed.input, response.tokensUsed.output);
        return response;
      } catch (err: unknown) {
        const error = err as Error & { status?: number };
        lastError = error;

        if (error.status === 429) {
          this.tracker.recordRateLimit(name);
          console.error(`[mars] ${name} rate-limited, trying next provider...`);
        } else {
          this.tracker.recordError(name, error.message);
          console.error(`[mars] ${name} error: ${error.message}, trying next provider...`);
        }
      }
    }

    throw new Error(
      `All providers failed. Last error: ${lastError?.message ?? "unknown"}`
    );
  }

  /** Get quota status across all providers */
  getStatus() {
    return this.tracker.getStatus();
  }

  private getProviderOrder(request: CompletionRequest): ProviderName[] {
    // If user specifies a preferred provider and it's available, try it first
    if (request.preferredProvider && this.tracker.isAvailable(request.preferredProvider)) {
      const rest = this.tracker
        .getAvailableSorted()
        .filter((n) => n !== request.preferredProvider);
      return [request.preferredProvider, ...rest];
    }

    switch (this.strategy) {
      case "least-used":
        return this.tracker.getAvailableSorted();

      case "round-robin": {
        const available = this.tracker.getAvailableSorted();
        if (available.length === 0) return [];
        this.roundRobinIndex = (this.roundRobinIndex + 1) % available.length;
        const rotated = [
          ...available.slice(this.roundRobinIndex),
          ...available.slice(0, this.roundRobinIndex),
        ];
        return rotated;
      }

      case "failover":
        // Use priority order - sorted by availability, primary first
        return this.tracker.getAvailableSorted();

      default:
        return this.tracker.getAvailableSorted();
    }
  }
}
