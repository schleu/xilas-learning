import type {
  AIGenerateRequest,
  AIProvider,
  AIStructuredRequest,
} from "./types.ts";

function buildMockPayload(schemaName: string): unknown {
  if (schemaName === "evaluate_written_answer") {
    return {
      score_percentual: 80,
      feedback: "Resposta mock: cobriu os pontos principais do enunciado.",
      pontos_acertados: ["Conceito central corretamente apresentado"],
      pontos_faltantes: ["Poderia citar o dispositivo legal"],
    };
  }
  throw new Error(`MockAIAdapter: schema não suportado "${schemaName}".`);
}

export class MockAIAdapter implements AIProvider {
  readonly name = "mock";

  async generateText(req: AIGenerateRequest): Promise<string> {
    return `[mock] ${req.userPrompt.slice(0, 120)}`;
  }

  async generateStructured<T>(req: AIStructuredRequest<T>): Promise<T> {
    return req.parse(buildMockPayload(req.schemaName));
  }
}
