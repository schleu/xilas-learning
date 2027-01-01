export interface ParsedAssunto {
  titulo: string;
  descricao: string;
}

export interface ParsedMateriaGroup {
  materiaNome: string | null;
  assuntos: ParsedAssunto[];
}

function cleanTrailingPunctuation(text: string): string {
  return text.replace(/[\s.;:]+$/g, "").trim();
}

function stripLeadingNumbering(text: string): string {
  return text.replace(/^\d+(?:\.\d+)*[.)]?(?:\s*[-–—]\s*|\s+)/, "").trim();
}

function cleanEditalArtifacts(text: string): string {
  let cleaned = text.trim();
  let previous = "";
  const trailingItemRefRegex =
    /\s*\((?:itens?|item)\s+[\d.,\s–—\-e]+(?:parte\s+\d+)?\)\s*$/i;

  while (cleaned !== previous) {
    previous = cleaned;
    cleaned = cleaned.replace(trailingItemRefRegex, "").trim();
  }

  // Remove numeração solta de subitem após vírgula (ex.: "Scrum, 8.2 Kanban, 8.3 XP")
  // sem afetar referências legais como "Lei 8.112" ou "Res. CMN 4.893/2021".
  cleaned = cleaned.replace(
    /,\s*\d+\.\d+(?:\.\d+)*[.)]?\s+(?=[A-Za-zÀ-ÖØ-öø-ÿ])/g,
    ", ",
  );

  return cleaned.trim();
}

function splitNumberedTopics(body: string): ParsedAssunto[] {
  const normalized = body.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  // Match numbered prefixes like "1 ", "2. ", "4.1 ", "5.1) ", "10.2.1 - "
  // at start of body or after sentence/line separators (". ", "; ", ": ", "\n").
  // The numbers themselves are discarded and used only as delimiters.
  const tokenRegex =
    /(?:^|\n\s*|[.;:]\s+)(\d+(?:\.\d+)*)[.)]?(?:\s*[-–—]\s*|\s+)(?=[^\d\s])/g;
  const matches = Array.from(normalized.matchAll(tokenRegex));

  if (matches.length > 0) {
    const items: ParsedAssunto[] = [];
    for (let i = 0; i < matches.length; i += 1) {
      const current = matches[i]!;
      const next = matches[i + 1];
      const contentStart = (current.index ?? 0) + current[0].length;
      const contentEnd = next?.index ?? normalized.length;
      const rawText = cleanEditalArtifacts(
        cleanTrailingPunctuation(
          normalized.slice(contentStart, contentEnd).replace(/\s+/g, " "),
        ),
      );

      if (!rawText) continue;

      items.push({
        titulo: rawText.slice(0, 180),
        descricao: rawText,
      });
    }
    return items;
  }

  // Fallback: split by newlines or semicolons when unnumbered
  const parts = normalized
    .split(/[\n;]+/)
    .map((p) =>
      cleanEditalArtifacts(
        cleanTrailingPunctuation(
          stripLeadingNumbering(p.replace(/^[-•*]\s*/, "")),
        ),
      ),
    )
    .filter(Boolean);

  return parts.map((p) => ({
    titulo: p.slice(0, 180),
    descricao: p,
  }));
}

const MATERIA_LINE_REGEX = /^([^:]{2,80}):\s*(.*)$/;

function parseMateriaHeader(
  line: string,
  prevLineEndedSentence: boolean,
): { materiaNome: string; rest: string } | null {
  const m = MATERIA_LINE_REGEX.exec(line);
  if (!m) return null;

  const prefix = m[1]!.trim();
  const rest = m[2]!.trim();

  // Avoid treating numbered items with ":" inside as a subject header (e.g., "1. Texto: exemplo")
  if (/^\d+(?:\.\d+)*[\s.)]/.test(prefix)) return null;
  // Avoid treating wrapped continuation lines starting with lowercase or containing sentence punctuation
  if (/^[a-zà-öø-ÿ]/.test(prefix)) return null;
  if (/[.;!?]/.test(prefix)) return null;

  const isAllUpper =
    prefix === prefix.toUpperCase() && /[A-ZÀ-ÖØ-Þ]/.test(prefix);
  const bodyStartsNumbered = /^\d+(?:\.\d+)*[.)]?\s+/.test(rest);

  if (
    prevLineEndedSentence ||
    rest.length === 0 ||
    bodyStartsNumbered ||
    isAllUpper
  ) {
    return { materiaNome: prefix, rest };
  }

  return null;
}

/**
 * Faz o parse de listas de assuntos coladas de editais, suportando:
 * - "LÍNGUA PORTUGUESA: 1 Compreensão... 2 Reconhecimento... 4.1 Emprego..."
 * - Textos com quebras de linha no meio das frases (copiados de PDFs)
 * - Múltiplas matérias em linhas separadas ("LÍNGUA PORTUGUESA: ..." e "LÍNGUA INGLESA: ...")
 * - Lista simples de assuntos sem prefixo de matéria ("1 ... 2 ... 3 ...")
 * Os números de tópicos/subtópicos ("1", "4.1", "5.1", ...) são usados como separadores e desprezados.
 */
export function parseAssuntosFromText(input: string): ParsedMateriaGroup[] {
  const trimmed = input.trim();
  if (!trimmed) return [];

  const lines = trimmed
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const rawGroups: Array<{ materiaNome: string | null; bodyLines: string[] }> =
    [];

  let prevLineEndedSentence = true;

  for (const line of lines) {
    const header = parseMateriaHeader(line, prevLineEndedSentence);
    if (header) {
      rawGroups.push({
        materiaNome: header.materiaNome,
        bodyLines: header.rest ? [header.rest] : [],
      });
    } else if (rawGroups.length > 0) {
      rawGroups[rawGroups.length - 1]!.bodyLines.push(line);
    } else {
      rawGroups.push({
        materiaNome: null,
        bodyLines: [line],
      });
    }

    prevLineEndedSentence = /[.;:!?]$/.test(line);
  }

  return rawGroups
    .map((g) => ({
      materiaNome: g.materiaNome,
      assuntos: splitNumberedTopics(g.bodyLines.join("\n")),
    }))
    .filter((g) => g.assuntos.length > 0);
}
