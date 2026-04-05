import {
  ProviderName,
  ProviderConfig,
  RoutingStrategy,
  TaskRequest,
  TaskResponse,
} from "../types/index.js";
import { QuotaTracker } from "../quota/tracker.js";
import { runTask } from "../providers/index.js";

const RATE_LIMIT_PATTERNS = [
  /rate.?limit/i,
  /too many requests/i,
  /429/i,
  /quota.*exceeded/i,
  /capacity/i,
  /overloaded/i,
];

function isRateLimitError(msg: string): boolean {
  return RATE_LIMIT_PATTERNS.some((p) => p.test(msg));
}

export class Router {
  private tracker: QuotaTracker;
  private strategy: RoutingStrategy;
  private roundRobinIndex = 0;
  private configs: ProviderConfig[];

  constructor(configs: ProviderConfig[], strategy: RoutingStrategy) {
    this.configs = configs;
    this.strategy = strategy;
    this.tracker = new QuotaTracker(configs);
  }

  /** Route a task to the best available CLI provider */
  async run(task: TaskRequest): Promise<TaskResponse> {
    const order = this.getProviderOrder(task);

    if (order.length === 0) {
      throw new Error(
        "No providers available. All CLIs are rate-limited or in cooldown. Wait and retry."
      );
    }

    let lastError: Error | undefined;

    for (const name of order) {
      this.tracker.startRequest(name);

      try {
        const response = await runTask(name, task);
        this.tracker.endRequest(name);
        return response;
      } catch (err: unknown) {
        const error = err as Error;
        lastError = error;

        if (isRateLimitError(error.message)) {
          this.tracker.recordRateLimit(name);
          console.error(`[mars] ${name} rate-limited, trying next provider...`);
        } else {
          this.tracker.recordError(name, error.message);
          console.error(`[mars] ${name} error: ${error.message}`);
        }
      }
    }

    throw new Error(`All providers failed. Last error: ${lastError?.message ?? "unknown"}`);
  }

  /** Run tasks in parallel across all available providers */
  async runParallel(tasks: TaskRequest[]): Promise<TaskResponse[]> {
    const results: Promise<TaskResponse>[] = [];

    for (const task of tasks) {
      results.push(this.run(task));
    }

    return Promise.all(results);
  }

  getStatus() {
    return this.tracker.getStatus();
  }

  private getProviderOrder(task: TaskRequest): ProviderName[] {
    if (task.preferredProvider && this.tracker.isAvailable(task.preferredProvider)) {
      const rest = this.tracker
        .getAvailableSorted()
        .filter((n) => n !== task.preferredProvider);
      return [task.preferredProvider!, ...rest];
    }

    switch (this.strategy) {
      case "round-robin": {
        const available = this.tracker.getAvailableSorted();
        if (available.length === 0) return [];
        this.roundRobinIndex = (this.roundRobinIndex + 1) % available.length;
        return [
          ...available.slice(this.roundRobinIndex),
          ...available.slice(0, this.roundRobinIndex),
        ];
      }

      case "least-used":
      case "failover":
      default:
        return this.tracker.getAvailableSorted();
    }
  }
}
