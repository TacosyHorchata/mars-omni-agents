import { ProviderConfig, ProviderName, RoutingStrategy } from "../types/index.js";

export interface MarsConfig {
  providers: ProviderConfig[];
  routingStrategy: RoutingStrategy;
}

const PROVIDER_DEFAULTS: Record<ProviderName, { priority: number; envDisable: string; envConcurrency: string }> = {
  claude:  { priority: 1, envDisable: "MARS_DISABLE_CLAUDE",  envConcurrency: "MARS_CLAUDE_CONCURRENCY" },
  gemini:  { priority: 2, envDisable: "MARS_DISABLE_GEMINI",  envConcurrency: "MARS_GEMINI_CONCURRENCY" },
  amazonq: { priority: 3, envDisable: "MARS_DISABLE_AMAZONQ", envConcurrency: "MARS_AMAZONQ_CONCURRENCY" },
  codex:   { priority: 4, envDisable: "MARS_DISABLE_CODEX",   envConcurrency: "MARS_CODEX_CONCURRENCY" },
};

export function loadConfig(): MarsConfig {
  const providers: ProviderConfig[] = [];

  for (const [name, defaults] of Object.entries(PROVIDER_DEFAULTS)) {
    const disabled = process.env[defaults.envDisable] === "1";
    if (!disabled) {
      providers.push({
        name: name as ProviderName,
        enabled: true,
        maxConcurrent: parseInt(process.env[defaults.envConcurrency] || "1", 10),
        priority: defaults.priority,
      });
    }
  }

  const strategy = (process.env.MARS_STRATEGY || "round-robin") as RoutingStrategy;

  return { providers, routingStrategy: strategy };
}
