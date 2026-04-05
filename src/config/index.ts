import { ProviderConfig, ProviderName, RoutingStrategy } from "../types/index.js";

export interface MarsConfig {
  providers: ProviderConfig[];
  routingStrategy: RoutingStrategy;
}

export function loadConfig(): MarsConfig {
  const providers: ProviderConfig[] = [];

  const claudeEnabled = process.env.MARS_DISABLE_CLAUDE !== "1";
  const codexEnabled = process.env.MARS_DISABLE_CODEX !== "1";

  if (claudeEnabled) {
    providers.push({
      name: "claude",
      enabled: true,
      maxConcurrent: parseInt(process.env.MARS_CLAUDE_CONCURRENCY || "1", 10),
      priority: 1,
    });
  }

  if (codexEnabled) {
    providers.push({
      name: "codex",
      enabled: true,
      maxConcurrent: parseInt(process.env.MARS_CODEX_CONCURRENCY || "1", 10),
      priority: 2,
    });
  }

  const strategy = (process.env.MARS_STRATEGY || "round-robin") as RoutingStrategy;

  return { providers, routingStrategy: strategy };
}
