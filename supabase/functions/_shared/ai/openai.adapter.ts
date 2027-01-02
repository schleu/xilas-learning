import { fetchJsonWithTimeout } from "./http.ts";
import {
  extractJsonFromText,
  type AIGenerateRequest,
  type AIProvider,
  type AIProviderConfig,
  type AIStructuredRequest,
} from "./types.ts";

export class OpenAIAdapter implements AIProvider {
  readonly name: string;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly extraHeaders?: Record<string, string>;
  private readonly supportsJsonObjectFormat: boolean;

  constructor(config: AIProviderConfig) {
    this.name = config.provider;
    this.apiKey = config.apiKey;
    this.model = config.model;
    this.baseUrl = (config.baseUrl || "https://api.openai.com/v1").replace(
      /\/+$/,
      "",
    );
    this.timeoutMs = config.timeoutMs;
    this.extraHeaders = config.extraHeaders;
    this.supportsJsonObjectFormat = config.supportsJsonObjectFormat ?? true;
  }

  private getChatCompletionsUrl(): string {
    return this.baseUrl.endsWith("/chat/completions")
      ? this.baseUrl
      : `${this.baseUrl}/chat/completions`;
  }

  private getHeaders(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.apiKey}`,
      ...(this.extraHeaders ?? {}),
    };
  }

  async generateText(req: AIGenerateRequest): Promise<string> {
    const json = await fetchJsonWithTimeout(
      this.getChatCompletionsUrl(),
      {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify({
          model: this.model,
          temperature: req.temperature ?? 0.2,
          max_tokens: req.maxTokens ?? 4096,
          messages: [
            { role: "system", content: req.systemPrompt },
            { role: "user", content: req.userPrompt },
          ],
        }),
      },
      this.timeoutMs,
      "OpenAI API",
    );

    const text = (json as { choices?: Array<{ message?: { content?: unknown } }> })
      ?.choices?.[0]?.message?.content;
    if (typeof text !== "string") {
      throw new Error("OpenAI API retornou resposta vazia.");
    }
    return text;
  }

  async generateStructured<T>(req: AIStructuredRequest<T>): Promise<T> {
    const body: Record<string, unknown> = {
      model: this.model,
      temperature: req.temperature ?? 0.1,
      max_tokens: req.maxTokens ?? 4096,
      messages: [
        {
          role: "system",
          content: `${req.systemPrompt}\n\nRetorne APENAS um objeto JSON válido (sem texto antes ou depois) seguindo EXATAMENTE este JSON Schema (use exatamente os mesmos nomes de chaves):\n${JSON.stringify(req.jsonSchema)}`,
        },
        { role: "user", content: req.userPrompt },
      ],
      ...(this.supportsJsonObjectFormat
        ? { response_format: { type: "json_object" } }
        : {}),
    };

    const json = await fetchJsonWithTimeout(
      this.getChatCompletionsUrl(),
      {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify(body),
      },
      this.timeoutMs,
      "OpenAI API",
    );

    const text = (json as { choices?: Array<{ message?: { content?: unknown } }> })
      ?.choices?.[0]?.message?.content;
    if (typeof text !== "string") {
      throw new Error("OpenAI API não retornou JSON estruturado.");
    }

    return req.parse(extractJsonFromText(text));
  }
}
