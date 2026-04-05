import { ProviderConfig, ProviderName, RoutingStrategy } from "../types/index.js";

export interface MarsConfig {
  providers: ProviderConfig[];
  routingStrategy: RoutingStrategy;
}

const DEFAULT_LIMITS: Record<ProviderName, { rpm: number; tpm: number }> = {
  claude: { rpm: 50, tpm: 100_000 },
  codex: { rpm: 60, tpm: 150_000 },
  gemini: { rpm: 60, tpm: 120_000 },
};

export function loadConfig(): MarsConfig {
  const providers: ProviderConfig[] = [];

  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  if (anthropicKey) {
    providers.push({
      name: "claude",
      apiKey: anthropicKey,
      model: process.env.CLAUDE_MODEL || "claude-sonnet-4-20250514",
      enabled: true,
      maxRequestsPerMinute: DEFAULT_LIMITS.claude.rpm,
      maxTokensPerMinute: DEFAULT_LIMITS.claude.tpm,
      priority: 1,
    });
  }

  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey) {
    providers.push({
      name: "codex",
      apiKey: openaiKey,
      model: process.env.CODEX_MODEL || "gpt-4o",
      enabled: true,
      maxRequestsPerMinute: DEFAULT_LIMITS.codex.rpm,
      maxTokensPerMinute: DEFAULT_LIMITS.codex.tpm,
      priority: 2,
    });
  }

  const googleKey = process.env.GOOGLE_API_KEY;
  if (googleKey) {
    providers.push({
      name: "gemini",
      apiKey: googleKey,
      model: process.env.GEMINI_MODEL || "gemini-2.0-flash",
      enabled: true,
      maxRequestsPerMinute: DEFAULT_LIMITS.gemini.rpm,
      maxTokensPerMinute: DEFAULT_LIMITS.gemini.tpm,
      priority: 3,
    });
  }

  const strategy = (process.env.ROUTING_STRATEGY || "least-used") as RoutingStrategy;

  return { providers, routingStrategy: strategy };
}
