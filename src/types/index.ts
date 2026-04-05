export type ProviderName = "claude" | "codex" | "gemini";

export type RoutingStrategy = "round-robin" | "least-used" | "failover";

export interface ProviderConfig {
  name: ProviderName;
  apiKey: string;
  model: string;
  enabled: boolean;
  maxRequestsPerMinute: number;
  maxTokensPerMinute: number;
  priority: number;
}

export interface QuotaState {
  provider: ProviderName;
  requestsUsed: number;
  tokensUsed: number;
  windowStart: number;
  isAvailable: boolean;
  lastError?: string;
  lastErrorAt?: number;
  cooldownUntil?: number;
}

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface CompletionRequest {
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  preferredProvider?: ProviderName;
}

export interface CompletionResponse {
  content: string;
  provider: ProviderName;
  model: string;
  tokensUsed: {
    input: number;
    output: number;
  };
}

export interface Provider {
  name: ProviderName;
  complete(request: CompletionRequest): Promise<CompletionResponse>;
}
