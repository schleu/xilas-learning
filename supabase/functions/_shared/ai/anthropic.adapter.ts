import {
  extractJsonFromText,
  type AIGenerateRequest,
  type AIProvider,
  type AIProviderConfig,
  type AIStructuredRequest,
} from "./types.ts";

export class AnthropicAdapter implements AIProvider {
  readonly name = "anthropic";
  private readonly apiKey: string;
  private readonly model: string;
  private readonly timeoutMs: number;

  constructor(config: AIProviderConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model;
    this.timeoutMs = config.timeoutMs;
  }

  async generateText(req: AIGenerateRequest): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: req.maxTokens ?? 4096,
          temperature: req.temperature ?? 0.2,
          system: req.systemPrompt,
          messages: [{ role: "user", content: req.userPrompt }],
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Anthropic API erro (${res.status}): ${errText}`);
      }

      const json = await res.json();
      const text = json?.content?.[0]?.text;
      if (typeof text !== "string") {
        throw new Error("Anthropic API retornou resposta vazia.");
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
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01",
        },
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
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Anthropic API erro (${res.status}): ${errText}`);
      }

      const json = await res.json();
      const toolUse = json?.content?.find(
        (c: { type?: string }) => c.type === "tool_use",
      );
      if (toolUse?.input) {
        return req.parse(toolUse.input);
      }

      const fallbackText = json?.content?.[0]?.text;
      if (typeof fallbackText === "string") {
        return req.parse(extractJsonFromText(fallbackText));
      }

      throw new Error("Anthropic API não retornou payload estruturado.");
    } finally {
      clearTimeout(timer);
    }
  }
}
