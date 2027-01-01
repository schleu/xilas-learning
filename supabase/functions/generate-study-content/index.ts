import { z } from "https://esm.sh/zod@3.25.28";
import { createAIProviderForTask } from "../_shared/ai/factory.ts";
import { getUserLlmPreference, requireAuth } from "../_shared/auth.ts";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/cors.ts";

const requestSchema = z.object({
  concurso_titulo: z.string().optional().default(""),
  banca_examinadora: z.string().optional().default(""),
  materia_nome: z.string().min(1),
  assunto_titulo: z.string().min(1),
  assunto_descricao: z.string().optional().default(""),
});

const referenceTipoSchema = z
  .enum(["lei", "livro", "artigo", "site", "edital", "outro"])
  .catch("outro");

const studyContentOut = z.object({
  resumo: z.string().min(10),
  conteudo_completo: z.string().min(20),
  referencias: z
    .array(
      z.object({
        titulo: z.string().min(1),
        tipo: referenceTipoSchema,
        autor_ou_orgao: z
          .string()
          .nullish()
          .transform((v) => v ?? ""),
        url: z
          .string()
          .nullish()
          .transform((v) => v ?? ""),
        observacao: z
          .string()
          .nullish()
          .transform((v) => v ?? ""),
      }),
    )
    .default([]),
});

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
        "Parâmetros inválidos para geração do conteúdo de estudo.",
        400,
        parsed.error.flatten(),
      );
    }

    const {
      concurso_titulo,
      banca_examinadora,
      materia_nome,
      assunto_titulo,
      assunto_descricao,
    } = parsed.data;

    const preferredLlm = await getUserLlmPreference(
      auth.supabase,
      auth.user.id,
      "generate_study_content",
    );
    const ai = createAIProviderForTask(preferredLlm);

    const bancaLine = banca_examinadora
      ? `Banca examinadora: ${banca_examinadora}`
      : "Banca examinadora: não especificada";
    const concursoLine = concurso_titulo
      ? `Concurso: ${concurso_titulo}`
      : "Concurso: geral";

    const userPrompt = [
      concursoLine,
      bancaLine,
      `Matéria: ${materia_nome}`,
      `Assunto: ${assunto_titulo}`,
      assunto_descricao ? `Descrição do edital: ${assunto_descricao}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const systemPrompt = [
      "Você é um professor especialista em concursos públicos no Brasil.",
      "Gere um material de estudo completo, didático, atualizado e estruturado em português brasileiro para o assunto informado.",
      "Se houver banca examinadora, destaque o estilo de cobrança e pegadinhas recorrentes dessa banca.",
      "Campos obrigatórios:",
      "- resumo: resumo esquematizado e de alta retenção em Markdown (tópicos curtos, termos em **negrito**, mnemônicos e principais pegadinhas de prova).",
      "- conteudo_completo: aula completa e bem organizada em Markdown com títulos (## e ###), explicações claras, exemplos práticos, tabelas comparativas quando útil e foco em prova.",
      "- referencias: de 3 a 6 referências confiáveis (leis, normas oficiais, livros consagrados, artigos técnicos, portais oficiais ou edital). Para o campo 'url', informe apenas URLs oficiais/raiz amplamente conhecidas (ex.: https://www.planalto.gov.br) ou deixe string vazia ('') — NUNCA invente links profundos fictícios.",
    ].join("\n");

    const data = await ai.generateStructured({
      schemaName: "generate_study_content",
      temperature: 0.25,
      maxTokens: 6144,
      jsonSchema: {
        type: "object",
        properties: {
          resumo: { type: "string" },
          conteudo_completo: { type: "string" },
          referencias: {
            type: "array",
            items: {
              type: "object",
              properties: {
                titulo: { type: "string" },
                tipo: {
                  type: "string",
                  enum: ["lei", "livro", "artigo", "site", "edital", "outro"],
                },
                autor_ou_orgao: { type: "string" },
                url: { type: "string" },
                observacao: { type: "string" },
              },
              required: ["titulo", "tipo"],
            },
          },
        },
        required: ["resumo", "conteudo_completo", "referencias"],
      },
      systemPrompt,
      userPrompt,
      parse: (raw) => studyContentOut.parse(raw),
    });

    return jsonResponse({ ok: true, data });
  } catch (err) {
    return errorResponse(
      "STUDY_CONTENT_ERROR",
      err instanceof Error
        ? err.message
        : "Erro ao gerar conteúdo de estudo com IA.",
      500,
    );
  }
});
