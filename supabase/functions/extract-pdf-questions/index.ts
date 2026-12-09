import { z } from "https://esm.sh/zod@3.25.28";
import { extractText } from "https://esm.sh/unpdf@0.12.1";
import { createAIProviderForTask } from "../_shared/ai/factory.ts";
import { getUserLlmPreference, requireAuth } from "../_shared/auth.ts";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/cors.ts";

const assuntoInputSchema = z.object({
  id: z.string().min(1),
  titulo: z.string().min(1),
});

const materiaInputSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  assuntos: z.array(assuntoInputSchema).default([]),
});

const requestSchema = z.object({
  pdfBase64: z.string().min(40),
  pdfFileName: z.string().max(255).optional(),
  materia_id: z.string().optional(),
  materia_nome: z.string().optional(),
  materias: z.array(materiaInputSchema).default([]),
  assuntos: z.array(assuntoInputSchema).default([]),
});

const extractedQuestionSchema = z.object({
  tipo: z.enum(["multipla_escolha", "escrita"]).default("multipla_escolha"),
  nivel: z
    .enum(["iniciante", "intermediario", "avancado", "especialista"])
    .default("intermediario"),
  materia_id: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  materia_sugerida: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  assunto_id: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  assunto_sugerido: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  enunciado: z.string().min(5),
  alternativas: z
    .object({
      a: z.string(),
      b: z.string(),
      c: z.string(),
      d: z.string(),
      e: z.string(),
    })
    .nullish()
    .transform((v) => v ?? null),
  gabarito_opcao: z
    .enum(["a", "b", "c", "d", "e"])
    .nullish()
    .transform((v) => v ?? null),
  resposta_esperada: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  explicacao: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
});

const outputSchema = z.object({
  items: z.array(extractedQuestionSchema).default([]),
});

const KNOWN_DISCIPLINE_HEADERS = [
  "lingua portuguesa",
  "portugues",
  "lingua inglesa",
  "ingles",
  "raciocinio logico",
  "raciocinio logico matematico",
  "matematica",
  "estatistica",
  "direito constitucional",
  "nocoes de direito constitucional",
  "direito administrativo",
  "nocoes de direito administrativo",
  "direito civil",
  "direito penal",
  "direito tributario",
  "legislacao",
  "etica",
  "etica no servico publico",
  "atualidades",
  "informatica",
  "nocoes de informatica",
  "tecnologia da informacao",
  "desenvolvimento de sistemas",
  "engenharia de software",
  "banco de dados",
  "redes de computadores",
  "seguranca da informacao",
  "arquitetura de sistemas",
  "administracao publica",
  "administracao geral",
  "economia",
  "contabilidade",
  "conhecimentos basicos",
  "conhecimentos gerais",
  "conhecimentos especificos",
];

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function decodeBase64ToBytes(rawBase64: string): Uint8Array {
  const cleaned = rawBase64.includes(",")
    ? (rawBase64.split(",").pop() ?? "")
    : rawBase64;
  const binary = atob(cleaned.replace(/\s+/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

interface DetectedSection {
  header: string;
  matchedMateriaId: string | null;
  matchedMateriaNome: string | null;
  content: string;
}

function matchMateriaByName(
  candidate: string,
  materias: Array<{ id: string; nome: string }>,
): { id: string; nome: string } | null {
  const normCand = normalizeText(candidate);
  if (!normCand) return null;

  for (const m of materias) {
    const normM = normalizeText(m.nome);
    if (!normM) continue;
    if (normM === normCand || normCand.includes(normM) || normM.includes(normCand)) {
      return m;
    }
  }
  return null;
}

function detectExamSections(
  rawText: string,
  materias: Array<{ id: string; nome: string }>,
): DetectedSection[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const normalizedUserMaterias = materias.map((m) => normalizeText(m.nome));

  const isSectionHeader = (line: string): boolean => {
    if (line.length < 4 || line.length > 90) return false;
    const norm = normalizeText(line);
    if (!norm) return false;
    if (KNOWN_DISCIPLINE_HEADERS.some((h) => norm === h || norm.startsWith(`${h} `))) {
      return true;
    }
    if (normalizedUserMaterias.some((m) => m && norm === m)) {
      return true;
    }
    return false;
  };

  const sections: DetectedSection[] = [];
  let currentHeader = "";
  let currentLines: string[] = [];

  for (const line of lines) {
    if (isSectionHeader(line)) {
      if (currentLines.length > 0) {
        const matched = matchMateriaByName(currentHeader, materias);
        sections.push({
          header: currentHeader,
          matchedMateriaId: matched?.id ?? null,
          matchedMateriaNome: matched?.nome ?? null,
          content: currentLines.join("\n"),
        });
      }
      currentHeader = line;
      currentLines = [];
    } else {
      currentLines.push(line);
    }
  }

  if (currentLines.length > 0) {
    const matched = matchMateriaByName(currentHeader, materias);
    sections.push({
      header: currentHeader,
      matchedMateriaId: matched?.id ?? null,
      matchedMateriaNome: matched?.nome ?? null,
      content: currentLines.join("\n"),
    });
  }

  return sections;
}

function buildTextChunks(
  sections: DetectedSection[],
  maxChunkChars = 14_000,
  maxChunks = 3,
): Array<{ sectionHint: string; matchedMateriaId: string | null; text: string }> {
  const chunks: Array<{
    sectionHint: string;
    matchedMateriaId: string | null;
    text: string;
  }> = [];

  let buffer = "";
  let currentHint = "";
  let currentMatId: string | null = null;

  for (const sec of sections) {
    const tagged = sec.header
      ? `\n=== SEÇÃO DETECTADA: ${sec.header} ===\n${sec.content}`
      : sec.content;

    if (buffer.length + tagged.length > maxChunkChars && buffer.length > 500) {
      chunks.push({
        sectionHint: currentHint,
        matchedMateriaId: currentMatId,
        text: buffer.slice(0, maxChunkChars),
      });
      if (chunks.length >= maxChunks) break;
      buffer = tagged.slice(0, maxChunkChars);
      currentHint = sec.header;
      currentMatId = sec.matchedMateriaId;
    } else {
      buffer = buffer ? `${buffer}\n${tagged}` : tagged;
      if (!currentHint && sec.header) {
        currentHint = sec.header;
        currentMatId = sec.matchedMateriaId;
      }
    }
  }

  if (buffer.trim().length > 60 && chunks.length < maxChunks) {
    chunks.push({
      sectionHint: currentHint,
      matchedMateriaId: currentMatId,
      text: buffer.slice(0, maxChunkChars),
    });
  }

  return chunks;
}

const jsonSchema = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          tipo: { type: "string", enum: ["multipla_escolha", "escrita"] },
          nivel: {
            type: "string",
            enum: ["iniciante", "intermediario", "avancado", "especialista"],
          },
          materia_id: { type: "string", nullable: true },
          materia_sugerida: { type: "string", nullable: true },
          assunto_id: { type: "string", nullable: true },
          assunto_sugerido: { type: "string", nullable: true },
          enunciado: { type: "string" },
          alternativas: {
            type: "object",
            nullable: true,
            properties: {
              a: { type: "string" },
              b: { type: "string" },
              c: { type: "string" },
              d: { type: "string" },
              e: { type: "string" },
            },
          },
          gabarito_opcao: {
            type: "string",
            nullable: true,
            enum: ["a", "b", "c", "d", "e"],
          },
          resposta_esperada: { type: "string", nullable: true },
          explicacao: { type: "string", nullable: true },
        },
        required: ["tipo", "nivel", "enunciado"],
      },
    },
  },
  required: ["items"],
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
        "Dados inválidos para extração de questões do PDF.",
        400,
        parsed.error.flatten(),
      );
    }

    const {
      pdfBase64,
      pdfFileName,
      materia_id,
      materia_nome,
      materias,
      assuntos,
    } = parsed.data;

    const bytes = decodeBase64ToBytes(pdfBase64);
    if (bytes.byteLength > 15 * 1024 * 1024) {
      return errorResponse(
        "PDF_TOO_LARGE",
        "O arquivo PDF excede 15 MB.",
        422,
      );
    }

    // Preserva separação por página/linha para melhorar detecção heurística de cabeçalhos
    const { text: rawPages } = await extractText(bytes, { mergePages: false });
    const structuredText = Array.isArray(rawPages)
      ? rawPages.join("\n\n")
      : String(rawPages ?? "");

    const cleanCheck = structuredText.replace(/\s+/g, " ").trim();
    if (cleanCheck.length < 60) {
      return errorResponse(
        "PDF_SCANNED_OR_EMPTY",
        "Não foi possível extrair texto deste PDF (pode ser um PDF escaneado em imagem).",
        422,
      );
    }

    // Consolida catálogo de matérias e assuntos do usuário
    const allMaterias = [...materias];
    if (materia_id && materia_nome && !allMaterias.some((m) => m.id === materia_id)) {
      allMaterias.push({
        id: materia_id,
        nome: materia_nome,
        assuntos,
      });
    }

    const validMateriaIds = new Set(allMaterias.map((m) => m.id));
    const validAssuntoIds = new Set<string>([
      ...assuntos.map((a) => a.id),
      ...allMaterias.flatMap((m) => m.assuntos.map((a) => a.id)),
    ]);
    const assuntoToMateria = new Map<string, string>();
    for (const m of allMaterias) {
      for (const a of m.assuntos) {
        assuntoToMateria.set(a.id, m.id);
      }
    }

    // Etapa 1: Heurística estrutural de seções/disciplinas do PDF
    const sections = detectExamSections(structuredText, allMaterias);
    const chunks = buildTextChunks(sections, 14_000, 3);

    const catalogPrompt =
      allMaterias.length > 0
        ? allMaterias
            .map((m) => {
              const assList =
                m.assuntos.length > 0
                  ? m.assuntos
                      .map((a) => `    - assunto_id: "${a.id}" | titulo: "${a.titulo}"`)
                      .join("\n")
                  : "    - (sem assuntos cadastrados ainda)";
              return `- materia_id: "${m.id}" | nome: "${m.nome}"\n${assList}`;
            })
            .join("\n")
        : "- Nenhuma matéria cadastrada ainda (use materia_id: null e preencha materia_sugerida + assunto_sugerido)";

    // Etapa 2: LLM escolhida pelo usuário para extract_questions_pdf (com fallback)
    const preferredLlm = await getUserLlmPreference(
      auth.supabase,
      auth.user.id,
      "extract_questions_pdf",
    );
    const ai = createAIProviderForTask(preferredLlm);

    const allExtracted: Array<
      z.infer<typeof extractedQuestionSchema> & {
        origem_classificacao: "heuristica" | "ia";
      }
    > = [];
    const seenEnunciados = new Set<string>();

    for (const chunk of chunks) {
      if (allExtracted.length >= 25) break;

      const extracted = await ai.generateStructured({
        schemaName: "extract_and_classify_pdf_questions",
        jsonSchema,
        systemPrompt: [
          "Você é um especialista em provas de concursos públicos brasileiros (Cebraspe, FGV, FCC, AOCP, Cesgranrio, etc.).",
          "Sua tarefa é EXTRAIR questões bem formadas do texto de um PDF de prova e CLASSIFICAR obrigatoriamente MATÉRIA e ASSUNTO de cada questão:",
          "- tipo: 'multipla_escolha' (quando tiver 5 alternativas a, b, c, d, e) ou 'escrita' (questão discursiva).",
          "- Para 'multipla_escolha', preencha exatamente as 5 alternativas (a, b, c, d, e) e determine o gabarito_opcao correto (usando o gabarito se presente no PDF ou resolvendo a questão corretamente).",
          "- Para 'escrita', preencha resposta_esperada.",
          "- nivel: classifique a dificuldade em 'iniciante', 'intermediario', 'avancado' ou 'especialista'.",
          "- IDENTIFICAÇÃO DE MATÉRIA E ASSUNTO:",
          "  1) Use os marcadores '=== SEÇÃO DETECTADA: ... ===' do PDF quando presentes.",
          "  2) Caso o PDF não identifique explicitamente a matéria ou assunto, USE SEU CONHECIMENTO (IA) para identificar exatamente a matéria e o assunto da questão.",
          "  3) Preencha materia_id com o UUID exato do catálogo do usuário quando houver correspondência (ou null) e SEMPRE preencha materia_sugerida com o nome limpo da disciplina (ex.: 'Língua Portuguesa', 'Engenharia de Software', 'Banco de Dados', 'Direito Administrativo').",
          "  4) Preencha assunto_id com o UUID exato do assunto cadastrado quando houver correspondência (ou null) e SEMPRE preencha assunto_sugerido com o nome objetivo do assunto.",
          "- explicacao: justificativa breve e didática do gabarito.",
          "- Extraia até 12 questões completas deste trecho.",
        ].join("\n"),
        userPrompt: [
          `Arquivo: ${pdfFileName ?? "prova.pdf"}`,
          materia_nome
            ? `Contexto preferencial de matéria: ${materia_nome} (se a prova contiver outras matérias, identifique a matéria real de cada questão)`
            : "Modo prova completa: identifique a matéria e o assunto real de cada questão.",
          chunk.sectionHint
            ? `Seção detectada heuristicamente neste trecho: ${chunk.sectionHint}`
            : "Nenhuma seção detectada heuristicamente neste trecho — use IA para identificar matéria e assunto.",
          `\nCatálogo de Matérias e Assuntos do usuário:\n${catalogPrompt}`,
          `\nTrecho do PDF:\n${chunk.text}`,
        ].join("\n"),
        parse: (raw) => outputSchema.parse(raw),
      });

      for (const item of extracted.items) {
        const isValid =
          item.tipo === "multipla_escolha"
            ? Boolean(
                item.alternativas &&
                  item.alternativas.a &&
                  item.alternativas.b &&
                  item.alternativas.c &&
                  item.alternativas.d &&
                  item.alternativas.e &&
                  item.gabarito_opcao,
              )
            : Boolean(item.resposta_esperada);

        if (!isValid) continue;

        const normKey = normalizeText(item.enunciado).slice(0, 120);
        if (!normKey || seenEnunciados.has(normKey)) continue;
        seenEnunciados.add(normKey);

        // Valida IDs contra o catálogo real do usuário
        const safeAssuntoId =
          item.assunto_id && validAssuntoIds.has(item.assunto_id)
            ? item.assunto_id
            : null;

        let safeMateriaId =
          item.materia_id && validMateriaIds.has(item.materia_id)
            ? item.materia_id
            : null;

        let origem: "heuristica" | "ia" = "ia";

        if (!safeMateriaId && safeAssuntoId) {
          safeMateriaId = assuntoToMateria.get(safeAssuntoId) ?? null;
        }
        if (!safeMateriaId && chunk.matchedMateriaId) {
          safeMateriaId = chunk.matchedMateriaId;
          origem = "heuristica";
        } else if (
          safeMateriaId &&
          chunk.matchedMateriaId &&
          safeMateriaId === chunk.matchedMateriaId
        ) {
          origem = "heuristica";
        }
        if (!safeMateriaId && item.materia_sugerida) {
          const matched = matchMateriaByName(item.materia_sugerida, allMaterias);
          if (matched) safeMateriaId = matched.id;
        }

        allExtracted.push({
          ...item,
          materia_id: safeMateriaId,
          materia_sugerida:
            item.materia_sugerida ||
            (chunk.sectionHint ? chunk.sectionHint : null) ||
            materia_nome ||
            null,
          assunto_id: safeAssuntoId,
          origem_classificacao: origem,
        });
      }
    }

    return jsonResponse({ ok: true, data: { items: allExtracted } });
  } catch (err) {
    return errorResponse(
      "EXTRACT_QUESTIONS_ERROR",
      err instanceof Error
        ? err.message
        : "Erro ao extrair e classificar questões do PDF.",
      500,
    );
  }
});
