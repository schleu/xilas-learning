import {
  extractJsonFromText,
  type AIGenerateRequest,
  type AIProvider,
  type AIProviderConfig,
  type AIStructuredRequest,
} from "./types.ts";

export class GeminiAdapter implements AIProvider {
  readonly name = "gemini";
  private readonly apiKey: string;
  private readonly model: string;
  private readonly timeoutMs: number;

  constructor(config: AIProviderConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model;
    this.timeoutMs = config.timeoutMs;
  }

  private getEndpoint(): string {
    return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
  }

  async generateText(req: AIGenerateRequest): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(this.getEndpoint(), {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: req.systemPrompt }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: req.userPrompt }],
            },
          ],
          generationConfig: {
            temperature: req.temperature ?? 0.2,
            maxOutputTokens: req.maxTokens ?? 4096,
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API erro (${res.status}): ${errText}`);
      }

      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof text !== "string") {
        throw new Error("Gemini API retornou resposta sem conteúdo textual.");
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
      const res = await fetch(this.getEndpoint(), {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: `${req.systemPrompt}\n\nResponda EXCLUSIVAMENTE em JSON válido seguindo o schema solicitado.`,
              },
            ],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: req.userPrompt }],
            },
          ],
          generationConfig: {
            temperature: req.temperature ?? 0.1,
            maxOutputTokens: req.maxTokens ?? 4096,
            responseMimeType: "application/json",
            responseSchema: req.jsonSchema,
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API erro (${res.status}): ${errText}`);
      }

      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof text !== "string") {
        throw new Error("Gemini API não retornou JSON estruturado.");
      }

      return req.parse(extractJsonFromText(text));
    } finally {
      clearTimeout(timer);
    }
  }
}
