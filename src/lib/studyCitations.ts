import { normalizeSearchText } from "@/features/concursos/studyHelpers";
import type { StudyReference } from "@/types/database";

const SUPERSCRIPT_DIGITS = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];
const SUPERSCRIPT_TO_DIGIT = new Map<string, string>(
  SUPERSCRIPT_DIGITS.map((ch, idx) => [ch, String(idx)]),
);

export const CITATION_TOKEN_REGEX =
  /(\[\^?\d+\](?!\()|[¹²³⁴⁵⁶⁷⁸⁹][⁰¹²³⁴⁵⁶⁷⁸⁹]*)/g;

const NORM_YEAR_RE = /\b\d{1,3}(?:\.\d{3})*\/\d{4}\b/g;
const REF_STOPWORDS = new Set([
  "sobre",
  "para",
  "com",
  "sem",
  "dos",
  "das",
  "nos",
  "nas",
  "uma",
  "por",
  "lei",
  "decreto",
  "resolucao",
  "circular",
  "complementar",
]);

export function toSuperscript(num: number): string {
  return String(num)
    .split("")
    .map((digit) => SUPERSCRIPT_DIGITS[Number(digit)] ?? digit)
    .join("");
}

export function parseCitationToken(token: string): number | null {
  const bracketMatch = token.match(/^\[\^?(\d+)\]$/);
  if (bracketMatch) {
    const parsed = Number.parseInt(bracketMatch[1]!, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  let digits = "";
  for (const ch of token) {
    const d = SUPERSCRIPT_TO_DIGIT.get(ch);
    if (!d) return null;
    digits += d;
  }
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function hasExplicitCitations(
  markdown: string,
  refCount: number,
): boolean {
  if (!markdown || refCount <= 0) return false;
  CITATION_TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CITATION_TOKEN_REGEX.exec(markdown)) !== null) {
    const num = parseCitationToken(match[1]!);
    if (num !== null && num >= 1 && num <= refCount) return true;
  }
  return false;
}

function getRefKeywords(titulo: string): Set<string> {
  const clean = normalizeSearchText(titulo.replace(/\([^)]*\)/g, " "))
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const words = new Set<string>();
  for (const w of clean.split(/\s+/)) {
    if (w.length >= 3 && !REF_STOPWORDS.has(w) && !/^\d+$/.test(w)) {
      words.add(w);
    }
  }
  return words;
}

export function annotateMarkdownWithReferences(
  markdown: string,
  references: StudyReference[],
): string {
  if (
    !markdown.trim() ||
    references.length === 0 ||
    hasExplicitCitations(markdown, references.length)
  ) {
    return markdown;
  }

  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const matchedRefs = new Set<number>();

  // 1) Anota citações exatas de leis/normas (ex.: 179/2021, 4.595/1964)
  references.forEach((ref, idx) => {
    const refNum = idx + 1;
    const normIds = ref.titulo.match(NORM_YEAR_RE) ?? [];
    if (normIds.length === 0) return;

    for (let li = 0; li < lines.length; li += 1) {
      const line = lines[li] ?? "";
      if (/^\|?\s*:?-{2,}/.test(line.trim())) continue;

      for (const normId of normIds) {
        const pos = line.indexOf(normId);
        if (pos === -1) continue;
        const afterPos = pos + normId.length;
        const rest = line.slice(afterPos);
        // Evita duplicar se já houver marcador logo em seguida
        if (/^\s*(\*\*)?\[\^?\d+\]/.test(rest)) continue;
        const boldClose = rest.startsWith("**") ? 2 : 0;
        const insertAt = afterPos + boldClose;
        lines[li] =
          `${line.slice(0, insertAt)} [${refNum}]${line.slice(insertAt)}`;
        matchedRefs.add(idx);
        break;
      }
    }
  });

  // 2) Para referências ainda não citadas, vincula ao heading mais relevante
  references.forEach((ref, idx) => {
    if (matchedRefs.has(idx)) return;
    const refKeywords = getRefKeywords(ref.titulo);
    if (refKeywords.size === 0) return;

    let bestLine = -1;
    let bestScore = 0;
    for (let li = 0; li < lines.length; li += 1) {
      const trimmed = (lines[li] ?? "").trim();
      if (!/^#{1,4}\s+/.test(trimmed)) continue;
      const headingWords = getRefKeywords(trimmed.replace(/^#{1,4}\s+/, ""));
      let overlap = 0;
      for (const kw of refKeywords) {
        if (headingWords.has(kw)) overlap += 1;
      }
      if (overlap > bestScore) {
        bestScore = overlap;
        bestLine = li;
      }
    }

    if (bestLine !== -1 && (bestScore >= 2 || refKeywords.size === 1)) {
      lines[bestLine] = `${lines[bestLine]} [${idx + 1}]`;
    }
  });

  return lines.join("\n");
}
