import { fetchJsonWithTimeout } from "./http.ts";
import {
  extractJsonFromText,
  type AIGenerateRequest,
  type AIProvider,
  type AIProviderConfig,
  type AIStructuredRequest,
} from "./types.ts";

const DEFAULT_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

export class GeminiAdapter implements AIProvider {
  readonly name = "gemini";
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(config: AIProviderConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model;
    this.baseUrl = (config.baseUrl || DEFAULT_GEMINI_BASE_URL).replace(
      /\/+$/,
      "",
    );
    this.timeoutMs = config.timeoutMs;
  }

  private getEndpoint(): string {
    return `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
  }

  async generateText(req: AIGenerateRequest): Promise<string> {
    const json = await fetchJsonWithTimeout(
      this.getEndpoint(),
      {
        method: "POST",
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
      },
      this.timeoutMs,
      "Gemini API",
    );

    const text = (
      json as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: unknown }> } }>;
      }
    )?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== "string") {
      throw new Error("Gemini API retornou resposta sem conteúdo textual.");
    }
    return text;
  }

  async generateStructured<T>(req: AIStructuredRequest<T>): Promise<T> {
    const json = await fetchJsonWithTimeout(
      this.getEndpoint(),
      {
        method: "POST",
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
      },
      this.timeoutMs,
      "Gemini API",
    );

    const text = (
      json as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: unknown }> } }>;
      }
    )?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== "string") {
      throw new Error("Gemini API não retornou JSON estruturado.");
    }

    return req.parse(extractJsonFromText(text));
  }
}
