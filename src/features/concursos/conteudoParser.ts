import { normalizeSearchText } from "@/features/concursos/studyHelpers";

export interface ParsedConteudoTopic {
  code?: string;
  text: string;
  subitems: string[];
  raw: string;
}

export interface ParsedConteudoDescricao {
  mode: "empty" | "meta" | "list";
  summaryText?: string;
  items: ParsedConteudoTopic[];
}

export const PT_STOPWORDS = new Set([
  "de", "da", "do", "das", "dos", "em", "na", "no", "nas", "nos",
  "para", "por", "com", "sem", "sob", "sobre", "entre", "ate", "apos",
  "que", "qual", "quais", "como", "mais", "menos", "muito",
  "outros", "outras", "outro", "outra", "acerca", "nocoes",
  "basico", "basicos", "basica", "basicas", "geral", "gerais",
  "especifico", "especificos", "especifica", "especificas",
  "item", "itens", "parte", "tipos", "tipo", "uso", "emprego",
  "dominio", "aplicada", "aplicado", "aplicadas", "aplicados",
]);

const LEADING_CODE_RE =
  /^(\d+(?:\.\d+)*(?:\s*[–-]\s*\d+(?:\.\d+)*)?)[.):\-\s]+\s*(.+)$/;
const STRIP_CODE_RE =
  /^\d+(?:\.\d+)*(?:\s*[–-]\s*\d+(?:\.\d+)*)?[.):\-\s]+\s*/;

export const normalizeForMatch = (text: string) =>
  normalizeSearchText(text)
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const stripTrailingParenthetical = (text: string) =>
  text.replace(/\s*\([^)]*\)\s*$/, "").trim();

export const stripLeadingCode = (text: string) =>
  text.replace(STRIP_CODE_RE, "").trim();

export const containsWholePhrase = (haystack: string, needle: string) =>
  Boolean(haystack && needle) &&
  (haystack === needle || ` ${haystack} `.includes(` ${needle} `));

export function getSignificantWords(text: string): Set<string> {
  const result = new Set<string>();
  for (const w of normalizeForMatch(text).split(" ")) {
    if (w.length >= 4 && !PT_STOPWORDS.has(w)) result.add(w);
  }
  return result;
}

function splitTopLevelSegments(input: string): string[] {
  const segments: string[] = [];
  let current = "";
  let parenDepth = 0;

  for (const ch of input) {
    if (ch === "(") parenDepth += 1;
    else if (ch === ")" && parenDepth > 0) parenDepth -= 1;
    else if ((ch === ";" || ch === "\n" || ch === "\r") && parenDepth === 0) {
      segments.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  segments.push(current);

  return segments
    .map((s) => s.trim().replace(/^[-•*]\s+/, "").replace(/[.;]+$/, "").trim())
    .filter(Boolean);
}

export function parseConteudoDescricao(
  descricao: string | null | undefined,
): ParsedConteudoDescricao {
  const trimmed = (descricao ?? "").trim();
  if (!trimmed) return { mode: "empty", items: [] };

  const segments = splitTopLevelSegments(trimmed);
  if (segments.length < 2) {
    return { mode: "meta", summaryText: trimmed, items: [] };
  }

  const items: ParsedConteudoTopic[] = segments.map((raw) => {
    const codeMatch = raw.match(LEADING_CODE_RE);
    const code = codeMatch ? codeMatch[1]!.replace(/\s+/g, "") : undefined;
    const body = codeMatch ? codeMatch[2]!.trim() : raw;

    const parenMatch = body.match(/^(.*?)\s*\(([^()]+)\)$/);
    if (parenMatch && parenMatch[2]!.includes(";")) {
      const text = parenMatch[1]!.trim();
      const subitems = parenMatch[2]!
        .split(";")
        .map((s) => s.trim().replace(/[.;]+$/, "").trim())
        .filter(Boolean);
      return { code, text: text || body, subitems, raw };
    }
    return { code, text: body, subitems: [], raw };
  });

  return { mode: "list", items };
}
