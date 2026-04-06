export type ProviderName = "claude" | "codex" | "gemini" | "amazonq";

export type RoutingStrategy = "round-robin" | "least-used" | "failover";

export interface ProviderConfig {
  name: ProviderName;
  enabled: boolean;
  maxConcurrent: number;
  priority: number;
}

export interface QuotaState {
  provider: ProviderName;
  requestsInWindow: number;
  activeRequests: number;
  windowStart: number;
  isAvailable: boolean;
  consecutiveErrors: number;
  lastError?: string;
  lastErrorAt?: number;
  cooldownUntil?: number;
}

export interface TaskRequest {
  prompt: string;
  workingDir?: string;
  preferredProvider?: ProviderName;
  allowedTools?: string[];
  timeout?: number;
}

export interface TaskResponse {
  content: string;
  provider: ProviderName;
  exitCode: number;
  durationMs: number;
}
