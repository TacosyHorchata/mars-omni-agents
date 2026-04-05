import OpenAI from "openai";
import {
  Provider,
  CompletionRequest,
  CompletionResponse,
  ProviderConfig,
} from "../types/index.js";

export class CodexProvider implements Provider {
  readonly name = "codex" as const;
  private client: OpenAI;
  private model: string;

  constructor(config: ProviderConfig) {
    this.client = new OpenAI({ apiKey: config.apiKey });
    this.model = config.model;
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    const messages = request.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const response = await this.client.chat.completions.create({
      model: this.model,
      max_tokens: request.maxTokens ?? 4096,
      temperature: request.temperature ?? 0.7,
      messages,
    });

    const choice = response.choices[0];

    return {
      content: choice?.message?.content ?? "",
      provider: "codex",
      model: response.model,
      tokensUsed: {
        input: response.usage?.prompt_tokens ?? 0,
        output: response.usage?.completion_tokens ?? 0,
      },
    };
  }
}
