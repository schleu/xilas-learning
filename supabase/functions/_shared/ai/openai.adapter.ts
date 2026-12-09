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

  constructor(config: AIProviderConfig) {
    this.name = config.provider;
    this.apiKey = config.apiKey;
    this.model = config.model;
    this.baseUrl = (config.baseUrl || "https://api.openai.com/v1").replace(
      /\/+$/,
      "",
    );
    this.timeoutMs = config.timeoutMs;
  }

  private getChatCompletionsUrl(): string {
    return this.baseUrl.endsWith("/chat/completions")
      ? this.baseUrl
      : `${this.baseUrl}/chat/completions`;
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.apiKey}`,
    };
    if (this.baseUrl.toLowerCase().includes("openrouter.ai")) {
      headers["HTTP-Referer"] = "https://xilas-learning.app";
      headers["X-Title"] = "xilas-learning";
    }
    return headers;
  }

  async generateText(req: AIGenerateRequest): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(this.getChatCompletionsUrl(), {
        method: "POST",
        signal: controller.signal,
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
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`OpenAI API erro (${res.status}): ${errText}`);
      }

      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content;
      if (typeof text !== "string") {
        throw new Error("OpenAI API retornou resposta vazia.");
      }
      return text;
    } finally {
      clearTimeout(timer);
    }
  }

  async generateStructured<T>(req: AIStructuredRequest<T>): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const isOpenRouter = this.baseUrl.toLowerCase().includes("openrouter.ai");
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
        ...(isOpenRouter ? {} : { response_format: { type: "json_object" } }),
      };

      const res = await fetch(this.getChatCompletionsUrl(), {
        method: "POST",
        signal: controller.signal,
        headers: this.getHeaders(),
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`OpenAI API erro (${res.status}): ${errText}`);
      }

      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content;
      if (typeof text !== "string") {
        throw new Error("OpenAI API não retornou JSON estruturado.");
      }

      return req.parse(extractJsonFromText(text));
    } finally {
      clearTimeout(timer);
    }
  }
}
