import { z } from "https://esm.sh/zod@3.25.28";
import { createAIProviderForTask } from "../_shared/ai/factory.ts";
import { getUserLlmPreference, requireAuth } from "../_shared/auth.ts";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/cors.ts";
import {
  fetchAssuntoStudyContext,
  formatStudyContextForPrompt,
} from "../_shared/studyContext.ts";

const requestSchema = z.object({
  enunciado: z.string().min(3),
  resposta_esperada: z.string().min(1),
  resposta_usuario: z.string().min(1),
  assunto_id: z.string().uuid().optional(),
  conteudo_base: z.string().optional(),
  nivel: z
    .enum(["iniciante", "intermediario", "avancado", "especialista"])
    .default("intermediario"),
});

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return errorResponse("METHOD_NOT_ALLOWED", "Use POST.", 405);
  }

  const auth = await requireAuth(req);
  if ("error" in auth) {
    return errorResponse("UNAUTHORIZED", auth.error, auth.status);
  }

  try {
    const body = await req.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "INVALID_INPUT",
        "Dados inválidos para avaliação.",
        400,
        parsed.error.flatten(),
      );
    }

    const {
      enunciado,
      resposta_esperada,
      resposta_usuario,
      assunto_id,
      conteudo_base,
      nivel,
    } = parsed.data;

    const studyContext = await fetchAssuntoStudyContext(
      auth.supabase,
      assunto_id,
      { conteudo_completo: conteudo_base },
    );
    const studyContextBlock = formatStudyContextForPrompt(studyContext, 4000);

    const preferredLlm = await getUserLlmPreference(
      auth.supabase,
      auth.user.id,
      "evaluate_written",
    );
    const ai = createAIProviderForTask(preferredLlm);
    const evaluated = await ai.generateStructured({
      schemaName: "evaluate_written_answer",
      jsonSchema,
      systemPrompt: `Você é um corretor rigoroso e didático de provas discursivas de concursos públicos brasileiros. Compare a resposta do candidato com a resposta esperada considerando o nível de dificuldade.${studyContextBlock ? " Utilize também o material de estudo do assunto como referência técnica para validar termos, exceções e conceitos." : ""} Atribua score_percentual de 0 a 100 e forneça feedback construtivo em português.`,
      userPrompt: [
        `Nível: ${nivel}`,
        `Pergunta: ${enunciado}`,
        `Resposta esperada: ${resposta_esperada}`,
        studyContextBlock,
        `Resposta do usuário: ${resposta_usuario}`,
      ]
        .filter(Boolean)
        .join("\n\n"),
      parse: (raw) => evaluationSchema.parse(raw),
    });

    const score = Math.round(evaluated.score_percentual);
    const veredito =
      score >= 70 ? "correta" : score >= 40 ? "parcial" : "incorreta";

    return jsonResponse({
      ok: true,
      data: {
        veredito,
        acertou: score >= 70,
        score_percentual: score,
        feedback: evaluated.feedback,
        pontos_acertados: evaluated.pontos_acertados,
        pontos_faltantes: evaluated.pontos_faltantes,
      },
    });
  } catch (err) {
    return errorResponse(
      "EVALUATION_ERROR",
      err instanceof Error ? err.message : "Erro ao avaliar resposta escrita.",
      500,
    );
  }
});
