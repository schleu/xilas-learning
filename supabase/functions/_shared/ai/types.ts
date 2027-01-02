export type SupportedAIProvider =
  | "gemini"
  | "openai"
  | "anthropic"
  | "openai_compatible";

export interface AIGenerateRequest {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}

export interface AIStructuredRequest<T> extends AIGenerateRequest {
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  parse: (raw: unknown) => T;
}

export interface AIProvider {
  readonly name: string;
  generateText(req: AIGenerateRequest): Promise<string>;
  generateStructured<T>(req: AIStructuredRequest<T>): Promise<T>;
}

export interface AIProviderConfig {
  provider: SupportedAIProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;
  timeoutMs: number;
  extraHeaders?: Record<string, string>;
  supportsJsonObjectFormat?: boolean;
}

export function extractJsonFromText(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}
