import { z } from "https://esm.sh/zod@3.25.28";
import { extractText } from "https://esm.sh/unpdf@0.12.1";
import { createAIProviderForTask } from "../_shared/ai/factory.ts";
import { getUserLlmPreference, requireAuth } from "../_shared/auth.ts";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/cors.ts";

const requestSchema = z
  .object({
    url: z.string().url("Informe uma URL válida.").optional(),
    pdfBase64: z.string().min(40).optional(),
    pdfFileName: z.string().max(255).optional(),
    rawTextFallback: z.string().min(30).max(80_000).optional(),
  })
  .refine(
    (data) => Boolean(data.url || data.pdfBase64 || data.rawTextFallback),
    {
      message: "Informe uma URL, envie um arquivo .pdf ou cole o texto.",
    },
  );

const conteudoItemSchema = z.object({
  titulo: z.string().min(1),
  descricao: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
});

const numericNullable = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((v) => {
    if (v === null || v === undefined || v === "") return null;
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    const normalized = v.replace(/[^\d,.-]/g, "").replace(",", ".");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  });

const stringOrArrayToText = z
  .union([z.string(), z.array(z.string()), z.null(), z.undefined()])
  .transform((v) => {
    if (v === null || v === undefined) return null;
    if (Array.isArray(v)) {
      const joined = v.map((s) => s.trim()).filter(Boolean).join("\n");
      return joined || null;
    }
    const trimmed = v.trim();
    return trimmed || null;
  });

const scrapedConcursoSchema = z.object({
  titulo: z.string().min(1).default("Concurso Público"),
  descricao: z
    .string()
    .nullish()
    .transform((v) => v ?? ""),
  valor: numericNullable,
  data_prova: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  horario_prova: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  tempo_prova: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  data_inscricao_inicio: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  data_inscricao_fim: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  edital_url: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  criterios_desempate: stringOrArrayToText,
  banca_examinadora: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  conteudos_programaticos: z
    .object({
      geral: z.array(conteudoItemSchema).default([]),
      especifico: z.array(conteudoItemSchema).default([]),
    })
    .nullish()
    .transform((v) => v ?? { geral: [], especifico: [] }),
  warnings: z
    .array(z.string())
    .nullish()
    .transform((v) => v ?? []),
});

function isSafePublicUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host === "0.0.0.0" ||
      host === "::1" ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function decodeBase64ToBytes(rawBase64: string): Uint8Array {
  const cleaned = rawBase64.includes(",")
    ? rawBase64.split(",").pop() ?? ""
    : rawBase64;
  const binary = atob(cleaned.replace(/\s+/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function htmlToCleanText(html: string): string {
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");

  const pdfLinks = Array.from(
    withoutScripts.matchAll(/href=["']([^"']+\.pdf[^"']*)["']/gi),
  )
    .map((m) => m[1])
    .slice(0, 5);

  const text = withoutScripts
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();

  const linksSection =
    pdfLinks.length > 0
      ? `\n\nLinks PDF encontrados: ${pdfLinks.join(", ")}`
      : "";

  return (text + linksSection).trim();
}

/**
 * Para editais extensos, preserva o cabeçalho + janelas ao redor de termos críticos
 * (data/horário da prova, duração, critérios de desempate e conteúdos programáticos).
 */
function selectRelevantEditalText(fullText: string, maxChars = 18_000): string {
  if (fullText.length <= maxChars) return fullText;

  const chunks: string[] = [fullText.slice(0, 6_500)];
  let totalLen = chunks[0].length;

  const patterns: Array<{ regex: RegExp; before: number; after: number }> = [
    {
      regex: /ser[aáã]o?\s+realizad[ao]s?|aplica[cç][aã]o\s+d[ao]s?\s+provas?/gi,
      before: 250,
      after: 1_200,
    },
    {
      regex: /dura[cç][aã]o\s+d[ao]\s+prova|tempo\s+(?:total\s+)?(?:para|de)\s+realiza[cç][aã]o/gi,
      before: 250,
      after: 900,
    },
    {
      regex: /crit[eé]rios?\s+de\s+desempate/gi,
      before: 150,
      after: 2_200,
    },
    {
      regex: /conte[uú]dos?\s+program[aá]ticos?|conhecimentos\s+(?:gerais|b[aá]sicos)/gi,
      before: 150,
      after: 3_500,
    },
    {
      regex: /conhecimentos\s+espec[ií]ficos/gi,
      before: 150,
      after: 3_500,
    },
  ];

  const usedRanges: Array<[number, number]> = [[0, 6_500]];

  for (const { regex, before, after } of patterns) {
    const match = regex.exec(fullText);
    if (!match || match.index === undefined) continue;

    const start = Math.max(0, match.index - before);
    const end = Math.min(fullText.length, match.index + after);

    const overlaps = usedRanges.some(
      ([s, e]) => start >= s && end <= e,
    );
    if (overlaps) continue;

    const slice = fullText.slice(start, end);
    if (totalLen + slice.length + 10 > maxChars) {
      const remaining = maxChars - totalLen - 10;
      if (remaining > 300) {
        chunks.push(slice.slice(0, remaining));
      }
      break;
    }

    usedRanges.push([start, end]);
    chunks.push(slice);
    totalLen += slice.length + 10;
  }

  return chunks.join("\n\n[...]\n\n");
}

const jsonSchema = {
  type: "object",
  properties: {
    titulo: { type: "string" },
    descricao: { type: "string" },
    valor: { type: "number", nullable: true },
    data_prova: { type: "string", nullable: true },
    horario_prova: { type: "string", nullable: true },
    tempo_prova: { type: "string", nullable: true },
    data_inscricao_inicio: { type: "string", nullable: true },
    data_inscricao_fim: { type: "string", nullable: true },
    edital_url: { type: "string", nullable: true },
    criterios_desempate: { type: "string", nullable: true },
    banca_examinadora: { type: "string", nullable: true },
    conteudos_programaticos: {
      type: "object",
      properties: {
        geral: {
          type: "array",
          items: {
            type: "object",
            properties: {
              titulo: { type: "string" },
              descricao: { type: "string", nullable: true },
            },
            required: ["titulo"],
          },
        },
        especifico: {
          type: "array",
          items: {
            type: "object",
            properties: {
              titulo: { type: "string" },
              descricao: { type: "string", nullable: true },
            },
            required: ["titulo"],
          },
        },
      },
      required: ["geral", "especifico"],
    },
    warnings: {
      type: "array",
      items: { type: "string" },
    },
  },
  required: ["titulo", "descricao", "conteudos_programaticos", "warnings"],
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
    const parsedInput = requestSchema.safeParse(body);
    if (!parsedInput.success) {
      return errorResponse(
        "INVALID_INPUT",
        "Dados de entrada inválidos.",
        400,
        parsedInput.error.flatten(),
      );
    }

    const { url, pdfBase64, pdfFileName, rawTextFallback } = parsedInput.data;
    let extractedContent = rawTextFallback ?? "";
    let detectedPdfUrl: string | null = null;
    let sourceLabel = url ?? "Texto colado manualmente";

    if (pdfBase64) {
      sourceLabel = `PDF enviado: ${pdfFileName ?? "edital.pdf"}`;
      const bytes = decodeBase64ToBytes(pdfBase64);
      if (bytes.byteLength > 15 * 1024 * 1024) {
        return errorResponse(
          "PDF_TOO_LARGE",
          "O PDF enviado excede 15 MB. Envie um arquivo menor ou cole o texto.",
          422,
        );
      }

      const { text } = await extractText(bytes, { mergePages: true });
      extractedContent = (typeof text === "string" ? text : "")
        .replace(/\s+/g, " ")
        .trim();

      if (extractedContent.length < 60) {
        return errorResponse(
          "PDF_SCANNED_OR_EMPTY",
          "Não foi possível extrair texto deste PDF (pode ser um PDF escaneado em imagem). Cole o texto manualmente.",
          422,
        );
      }
    } else if (url && !rawTextFallback) {
      if (!isSafePublicUrl(url)) {
        return errorResponse(
          "UNSAFE_URL",
          "URL bloqueada por política de segurança.",
          400,
        );
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20_000);
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (compatible; xilas-learning-bot/1.0; +https://xilas-learning.app)",
            Accept:
              "application/pdf,text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
          },
        });

        if (!res.ok) {
          return errorResponse(
            "SCRAPE_BLOCKED",
            `O site retornou HTTP ${res.status}. Envie o arquivo .pdf ou cole o texto do edital.`,
            422,
          );
        }

        const contentType = (res.headers.get("content-type") || "").toLowerCase();
        const isPdf =
          contentType.includes("application/pdf") ||
          url.toLowerCase().split("?")[0].endsWith(".pdf");

        if (isPdf) {
          detectedPdfUrl = url;
          const buffer = await res.arrayBuffer();
          if (buffer.byteLength > 15 * 1024 * 1024) {
            return errorResponse(
              "PDF_TOO_LARGE",
              "O PDF do edital excede 15 MB. Cole os trechos principais manualmente.",
              422,
            );
          }

          const { text } = await extractText(new Uint8Array(buffer), {
            mergePages: true,
          });
          extractedContent = (typeof text === "string" ? text : "")
            .replace(/\s+/g, " ")
            .trim();

          if (extractedContent.length < 60) {
            return errorResponse(
              "PDF_SCANNED_OR_EMPTY",
              "Não foi possível extrair texto deste PDF (pode ser um PDF escaneado em imagem). Cole o texto manualmente.",
              422,
            );
          }
        } else {
          const html = (await res.text()).slice(0, 2_000_000);
          extractedContent = htmlToCleanText(html);
          if (extractedContent.length < 80) {
            return errorResponse(
              "SCRAPE_EMPTY",
              "Não foi possível extrair texto suficiente da página (possível SPA). Envie o .pdf ou cole o texto.",
              422,
            );
          }
        }
      } finally {
        clearTimeout(timeout);
      }
    }

    const condensedContent = selectRelevantEditalText(extractedContent, 18_000);

    const isPdfMode = Boolean(
      pdfBase64 || (url && url.toLowerCase().includes(".pdf")),
    );
    const preferredLlm = await getUserLlmPreference(
      auth.supabase,
      auth.user.id,
      isPdfMode ? "extract_concurso_pdf" : "scrape_concurso",
    );
    const ai = createAIProviderForTask(preferredLlm);
    const result = await ai.generateStructured({
      schemaName: "extract_concurso_data",
      jsonSchema,
      systemPrompt: [
        "Você é um extrator especialista em editais de concursos públicos brasileiros.",
        "Extraia dados estruturados com máxima precisão:",
        "- data_prova: converta datas por extenso para YYYY-MM-DD (ex.: '17 de novembro de 2024' -> '2024-11-17'). Atenção especial a trechos logo após termos como 'será realizada', 'serão realizadas', 'aplicação das provas'.",
        "- horario_prova: extraia o horário exato da prova (ex.: '13h às 18h', '08:00 às 12:30', inclusive horário de Brasília/local se informado), frequentemente localizado junto à data após 'será realizada'.",
        "- tempo_prova: extraia o tempo total / duração para realização da prova (ex.: '4 horas e 30 minutos', '5 horas').",
        "- criterios_desempate: extraia em ordem numerada (1., 2., 3...) os critérios da seção 'CRITÉRIOS DE DESEMPATE' do edital.",
        "- data_inscricao_inicio / data_inscricao_fim: formato YYYY-MM-DD (ou null).",
        "- valor: número decimal em reais (ou null).",
        "- conteudos_programaticos: separe claramente em 'geral' (conhecimentos básicos/gerais) e 'especifico' (conhecimentos específicos).",
        "- warnings: liste campos que não estavam explícitos no trecho fornecido.",
      ].join("\n"),
      userPrompt: `Origem: ${sourceLabel}\n\nConteúdo:\n${condensedContent}`,
      parse: (raw) => scrapedConcursoSchema.parse(raw),
    });

    return jsonResponse({
      ok: true,
      data: {
        ...result,
        edital_url: result.edital_url || detectedPdfUrl,
        source_url: url ?? null,
      },
    });
  } catch (err) {
    return errorResponse(
      "SCRAPE_ERROR",
      err instanceof Error ? err.message : "Erro ao processar scraping.",
      500,
    );
  }
});
