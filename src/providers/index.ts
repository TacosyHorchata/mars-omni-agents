import { Provider, ProviderConfig } from "../types/index.js";
import { ClaudeProvider } from "./claude.js";
import { CodexProvider } from "./codex.js";

export function createProvider(config: ProviderConfig): Provider {
  switch (config.name) {
    case "claude":
      return new ClaudeProvider(config);
    case "codex":
      return new CodexProvider(config);
    default:
      throw new Error(`Unsupported provider: ${config.name}`);
  }
}

export { ClaudeProvider } from "./claude.js";
export { CodexProvider } from "./codex.js";
