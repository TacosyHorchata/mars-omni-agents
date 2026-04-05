import Anthropic from "@anthropic-ai/sdk";
import {
  Provider,
  CompletionRequest,
  CompletionResponse,
  ProviderConfig,
} from "../types/index.js";

export class ClaudeProvider implements Provider {
  readonly name = "claude" as const;
  private client: Anthropic;
  private model: string;

  constructor(config: ProviderConfig) {
    this.client = new Anthropic({ apiKey: config.apiKey });
    this.model = config.model;
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    const systemMsg = request.messages.find((m) => m.role === "system");
    const nonSystemMsgs = request.messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));

    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: request.maxTokens ?? 4096,
      temperature: request.temperature ?? 0.7,
      system: systemMsg?.content,
      messages: nonSystemMsgs,
    });

    const textBlock = response.content.find((b) => b.type === "text");

    return {
      content: textBlock?.text ?? "",
      provider: "claude",
      model: response.model,
      tokensUsed: {
        input: response.usage.input_tokens,
        output: response.usage.output_tokens,
      },
    };
  }
}
