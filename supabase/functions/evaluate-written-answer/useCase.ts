import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { z } from "https://esm.sh/zod@3.25.28";
import type { AIProvider } from "../_shared/ai/types.ts";
import {
  fetchAssuntoStudyContext,
  formatStudyContextForPrompt,
} from "../_shared/studyContext.ts";

const evaluationSchema = z.object({
  score_percentual: z.number().min(0).max(100),
  feedback: z.string().min(1),
  pontos_acertados: z.array(z.string()).default([]),
  pontos_faltantes: z.array(z.string()).default([]),
});

const jsonSchema = {
  type: "object",
  properties: {
    score_percentual: { type: "number" },
    feedback: { type: "string" },
    pontos_acertados: { type: "array", items: { type: "string" } },
    pontos_faltantes: { type: "array", items: { type: "string" } },
  },
  required: [
    "score_percentual",
    "feedback",
    "pontos_acertados",
    "pontos_faltantes",
  ],
};

export async function evaluateWrittenAnswerUseCase(params: {
  supabase: SupabaseClient;
  ai: AIProvider;
  enunciado: string;
  resposta_esperada: string;
  resposta_usuario: string;
  assunto_id?: string;
  conteudo_base?: string;
  nivel: "iniciante" | "intermediario" | "avancado" | "especialista";
}) {
  const studyContext = await fetchAssuntoStudyContext(
    params.supabase,
    params.assunto_id,
    { conteudo_completo: params.conteudo_base },
  );
  const studyContextBlock = formatStudyContextForPrompt(studyContext, 4000);

  const evaluated = await params.ai.generateStructured({
    schemaName: "evaluate_written_answer",
    jsonSchema,
    systemPrompt: `Você é um corretor rigoroso e didático de provas discursivas de concursos públicos brasileiros. Compare a resposta do candidato com a resposta esperada considerando o nível de dificuldade.${studyContextBlock ? " Utilize também o material de estudo do assunto como referência técnica para validar termos, exceções e conceitos." : ""} Atribua score_percentual de 0 a 100 e forneça feedback construtivo em português.`,
    userPrompt: [
      `Nível: ${params.nivel}`,
      `Pergunta: ${params.enunciado}`,
      `Resposta esperada: ${params.resposta_esperada}`,
      studyContextBlock,
      `Resposta do usuário: ${params.resposta_usuario}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    parse: (raw) => evaluationSchema.parse(raw),
  });

  const score = Math.round(evaluated.score_percentual);
  const veredito =
    score >= 70 ? "correta" : score >= 40 ? "parcial" : "incorreta";

  return {
    veredito,
    acertou: score >= 70,
    score_percentual: score,
    feedback: evaluated.feedback,
    pontos_acertados: evaluated.pontos_acertados,
    pontos_faltantes: evaluated.pontos_faltantes,
  };
}
