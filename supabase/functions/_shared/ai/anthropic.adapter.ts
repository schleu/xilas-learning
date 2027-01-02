import { fetchJsonWithTimeout } from "./http.ts";
import {
  extractJsonFromText,
  type AIGenerateRequest,
  type AIProvider,
  type AIProviderConfig,
  type AIStructuredRequest,
} from "./types.ts";

const DEFAULT_ANTHROPIC_BASE_URL = "https://api.anthropic.com/v1";

export class AnthropicAdapter implements AIProvider {
  readonly name = "anthropic";
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(config: AIProviderConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model;
    this.baseUrl = (config.baseUrl || DEFAULT_ANTHROPIC_BASE_URL).replace(
      /\/+$/,
      "",
    );
    this.timeoutMs = config.timeoutMs;
  }

  private getEndpoint(): string {
    return this.baseUrl.endsWith("/messages")
      ? this.baseUrl
      : `${this.baseUrl}/messages`;
  }

  private getHeaders(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      "x-api-key": this.apiKey,
      "anthropic-version": "2023-06-01",
    };
  }

  async generateText(req: AIGenerateRequest): Promise<string> {
    const json = await fetchJsonWithTimeout(
      this.getEndpoint(),
      {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify({
          model: this.model,
          max_tokens: req.maxTokens ?? 4096,
          temperature: req.temperature ?? 0.2,
          system: req.systemPrompt,
          messages: [{ role: "user", content: req.userPrompt }],
        }),
      },
      this.timeoutMs,
      "Anthropic API",
    );

    const text = (json as { content?: Array<{ text?: unknown }> })?.content?.[0]
      ?.text;
    if (typeof text !== "string") {
      throw new Error("Anthropic API retornou resposta vazia.");
    }
    return text;
  }

  async generateStructured<T>(req: AIStructuredRequest<T>): Promise<T> {
    const json = await fetchJsonWithTimeout(
      this.getEndpoint(),
      {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify({
          model: this.model,
          max_tokens: req.maxTokens ?? 4096,
          temperature: req.temperature ?? 0.1,
          system: req.systemPrompt,
          tools: [
            {
              name: req.schemaName,
              description: "Retorna a resposta estruturada conforme schema.",
              input_schema: req.jsonSchema,
            },
          ],
          tool_choice: { type: "tool", name: req.schemaName },
          messages: [{ role: "user", content: req.userPrompt }],
        }),
      },
      this.timeoutMs,
      "Anthropic API",
    );

    const content = (
      json as {
        content?: Array<{ type?: string; input?: unknown; text?: unknown }>;
      }
    )?.content;
    const toolUse = content?.find((c) => c.type === "tool_use");
    if (toolUse?.input) {
      return req.parse(toolUse.input);
    }

    const fallbackText = content?.[0]?.text;
    if (typeof fallbackText === "string") {
      return req.parse(extractJsonFromText(fallbackText));
    }

    throw new Error("Anthropic API não retornou payload estruturado.");
  }
}
