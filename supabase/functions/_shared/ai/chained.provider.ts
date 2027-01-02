import type {
  AIGenerateRequest,
  AIProvider,
  AIStructuredRequest,
} from "./types.ts";

export class ChainedAIProvider implements AIProvider {
  readonly name: string;

  constructor(private readonly providers: AIProvider[]) {
    this.name = providers.map((p) => p.name).join("->");
  }

  async generateText(req: AIGenerateRequest): Promise<string> {
    const errors: string[] = [];
    for (const provider of this.providers) {
      try {
        return await provider.generateText(req);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[AI] Tentativa (${provider.name}) falhou: ${msg}`);
        errors.push(msg);
      }
    }
    throw new Error(
      `Todas as tentativas de LLM falharam: ${errors.join(" | ")}`,
    );
  }

  async generateStructured<T>(req: AIStructuredRequest<T>): Promise<T> {
    const errors: string[] = [];
    for (const provider of this.providers) {
      try {
        return await provider.generateStructured(req);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(
          `[AI] Tentativa structured (${provider.name}) falhou: ${msg}`,
        );
        errors.push(msg);
      }
    }
    throw new Error(
      `Todas as tentativas de LLM falharam: ${errors.join(" | ")}`,
    );
  }
}
