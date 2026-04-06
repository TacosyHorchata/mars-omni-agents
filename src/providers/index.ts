import { ProviderName, TaskRequest, TaskResponse } from "../types/index.js";
import { runClaude } from "./claude.js";
import { runCodex } from "./codex.js";
import { runGemini } from "./gemini.js";
import { runAmazonQ } from "./amazonq.js";

export function runTask(provider: ProviderName, task: TaskRequest): Promise<TaskResponse> {
  switch (provider) {
    case "claude":
      return runClaude(task);
    case "codex":
      return runCodex(task);
    case "gemini":
      return runGemini(task);
    case "amazonq":
      return runAmazonQ(task);
    default:
      throw new Error(`Unknown provider: ${provider}`);
  }
}

export { runClaude } from "./claude.js";
export { runCodex } from "./codex.js";
export { runGemini } from "./gemini.js";
export { runAmazonQ } from "./amazonq.js";
