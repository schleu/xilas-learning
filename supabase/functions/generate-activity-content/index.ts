import { z } from "https://esm.sh/zod@3.25.28";
import { createAIProviderForTask } from "../_shared/ai/factory.ts";
import { getUserLlmPreference, requireAuth } from "../_shared/auth.ts";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/cors.ts";
import {
  fetchAssuntoStudyContext,
  formatStudyContextForPrompt,
} from "../_shared/studyContext.ts";

const requestSchema = z.object({
  tipo: z.enum(["flashcard", "flipcard", "quiz", "quiz_escrito"]),
  materia_nome: z.string().min(1),
  assunto_id: z.string().uuid().optional(),
  assunto_titulo: z.string().min(1),
  assunto_descricao: z.string().default(""),
  assunto_resumo: z.string().optional(),
  assunto_conteudo: z.string().optional(),
  nivel: z
    .enum(["iniciante", "intermediario", "avancado", "especialista"])
    .default("intermediario"),
  quantidade: z.number().int().min(1).max(15).default(5),
  existing_items: z.array(z.string()).max(150).default([]),
});

const flashcardOut = z.object({
  items: z.array(
    z.object({
      topicos: z.array(z.string().min(1)).min(2).max(6),
    }),
  ),
});

const flipcardOut = z.object({
  items: z.array(
    z.object({
      pergunta: z.string().min(3),
      resposta: z.string().min(2),
    }),
  ),
});

const quizOut = z.object({
  items: z.array(
    z.object({
      enunciado: z.string().min(5),
      alternativas: z.object({
        a: z.string().min(1),
        b: z.string().min(1),
        c: z.string().min(1),
        d: z.string().min(1),
        e: z.string().min(1),
      }),
      gabarito_opcao: z.enum(["a", "b", "c", "d", "e"]),
      explicacao: z.string().nullish().transform((v) => v ?? ""),
    }),
  ),
});

const quizEscritoOut = z.object({
  items: z.array(
    z.object({
      enunciado: z.string().min(5),
      resposta_esperada: z.string().min(3),
      explicacao: z.string().nullish().transform((v) => v ?? ""),
    }),
  ),
});

function normalizeKey(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function deduplicateItems<T>(
  items: T[],
  existingItems: string[],
  getKey: (item: T) => string,
): T[] {
  const seen = new Set(existingItems.map(normalizeKey).filter(Boolean));
  const unique: T[] = [];
  for (const item of items) {
    const k = normalizeKey(getKey(item));
    if (!k || seen.has(k)) continue;
    seen.add(k);
    unique.push(item);
  }
  return unique;
}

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
        "Parâmetros inválidos para geração.",
        400,
        parsed.error.flatten(),
      );
    }

    const {
      tipo,
      materia_nome,
      assunto_id,
      assunto_titulo,
      assunto_descricao,
      assunto_resumo,
      assunto_conteudo,
      nivel,
      quantidade,
      existing_items,
    } = parsed.data;

    const studyContext = await fetchAssuntoStudyContext(
      auth.supabase,
      assunto_id,
      {
        resumo: assunto_resumo,
        conteudo_completo: assunto_conteudo,
      },
    );
    const studyContextBlock = formatStudyContextForPrompt(studyContext, 8000);

    const taskKey =
      tipo === "flashcard" || tipo === "flipcard"
        ? "generate_activity"
        : "generate_questions";
    const preferredLlm = await getUserLlmPreference(
      auth.supabase,
      auth.user.id,
      taskKey,
    );
    const ai = createAIProviderForTask(preferredLlm);

    const existingBlock =
      existing_items.length > 0
        ? `\n\nItens/perguntas JÁ EXISTENTES (NUNCA gere nenhuma pergunta igual a estas; questões similares abordando o mesmo tema sob outro ângulo são permitidas):\n${existing_items
            .slice(0, 60)
            .map((item, idx) => `${idx + 1}. ${item.slice(0, 220)}`)
            .join("\n")}`
        : "";

    const baseContext = [
      `Matéria: ${materia_nome}`,
      `Assunto: ${assunto_titulo}`,
      `Descrição: ${assunto_descricao}`,
      `Nível: ${nivel}`,
      `Quantidade exata desejada: ${quantidade}`,
      studyContextBlock,
      existingBlock,
    ]
      .filter(Boolean)
      .join("\n\n");

    const studyGroundingRule = studyContextBlock
      ? "Quando o MATERIAL DE ESTUDO DO ASSUNTO for fornecido, baseie os itens diretamente nesse material (conceitos, regras, legislação, tabelas e pegadinhas descritas nele) sem contradizê-lo."
      : "";

    const noDuplicateRule =
      "Regra obrigatória: NÃO gere perguntas iguais às já existentes nem repita perguntas dentro do mesmo lote (questões similares sob outro ângulo são permitidas).";

    if (tipo === "flashcard") {
      const data = await ai.generateStructured({
        schemaName: "generate_flashcards",
        jsonSchema: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  topicos: { type: "array", items: { type: "string" } },
                },
                required: ["topicos"],
              },
            },
          },
          required: ["items"],
        },
        systemPrompt: `Gere flashcards de estudo para concursos públicos em português. Cada flashcard deve conter de 3 a 5 tópicos MUITO curtos (no máximo 6 palavras por tópico). ${studyGroundingRule} ${noDuplicateRule}`,
        userPrompt: baseContext,
        parse: (raw) => flashcardOut.parse(raw),
      });
      const items = deduplicateItems(
        data.items,
        existing_items,
        (it) => it.topicos.join(" "),
      ).slice(0, quantidade);
      return jsonResponse({ ok: true, data: { items } });
    }

    if (tipo === "flipcard") {
      const data = await ai.generateStructured({
        schemaName: "generate_flipcards",
        jsonSchema: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  pergunta: { type: "string" },
                  resposta: { type: "string" },
                },
                required: ["pergunta", "resposta"],
              },
            },
          },
          required: ["items"],
        },
        systemPrompt: `Gere flipcards (frente: pergunta direta, verso: resposta objetiva) para concursos públicos em português. ${studyGroundingRule} ${noDuplicateRule}`,
        userPrompt: baseContext,
        parse: (raw) => flipcardOut.parse(raw),
      });
      const items = deduplicateItems(
        data.items,
        existing_items,
        (it) => it.pergunta,
      ).slice(0, quantidade);
      return jsonResponse({ ok: true, data: { items } });
    }

    if (tipo === "quiz") {
      const data = await ai.generateStructured({
        schemaName: "generate_quiz",
        jsonSchema: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  enunciado: { type: "string" },
                  alternativas: {
                    type: "object",
                    properties: {
                      a: { type: "string" },
                      b: { type: "string" },
                      c: { type: "string" },
                      d: { type: "string" },
                      e: { type: "string" },
                    },
                    required: ["a", "b", "c", "d", "e"],
                  },
                  gabarito_opcao: {
                    type: "string",
                    enum: ["a", "b", "c", "d", "e"],
                  },
                  explicacao: { type: "string" },
                },
                required: [
                  "enunciado",
                  "alternativas",
                  "gabarito_opcao",
                  "explicacao",
                ],
              },
            },
          },
          required: ["items"],
        },
        systemPrompt: `Gere questões estilo banca de concurso público em português com EXATAMENTE 5 alternativas (a, b, c, d, e), apenas uma correta, e uma explicação concisa. ${studyGroundingRule} ${noDuplicateRule}`,
        userPrompt: baseContext,
        parse: (raw) => quizOut.parse(raw),
      });
      const items = deduplicateItems(
        data.items,
        existing_items,
        (it) => it.enunciado,
      ).slice(0, quantidade);
      return jsonResponse({ ok: true, data: { items } });
    }

    const data = await ai.generateStructured({
      schemaName: "generate_quiz_escrito",
      jsonSchema: {
        type: "object",
        properties: {
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                enunciado: { type: "string" },
                resposta_esperada: { type: "string" },
                explicacao: { type: "string" },
              },
              required: ["enunciado", "resposta_esperada", "explicacao"],
            },
          },
        },
        required: ["items"],
      },
      systemPrompt: `Gere questões discursivas curtas para concursos públicos em português com enunciado claro, resposta esperada objetiva e explicação. ${studyGroundingRule} ${noDuplicateRule}`,
      userPrompt: baseContext,
      parse: (raw) => quizEscritoOut.parse(raw),
    });

    const items = deduplicateItems(
      data.items,
      existing_items,
      (it) => it.enunciado,
    ).slice(0, quantidade);

    return jsonResponse({ ok: true, data: { items } });
  } catch (err) {
    return errorResponse(
      "GENERATION_ERROR",
      err instanceof Error ? err.message : "Erro ao gerar conteúdo com IA.",
      500,
    );
  }
});
