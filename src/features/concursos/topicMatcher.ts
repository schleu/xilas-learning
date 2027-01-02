import {
  compareAssuntos,
  type AssuntoMatchSource,
} from "@/features/concursos/catalogResolver";
import {
  containsWholePhrase,
  getSignificantWords,
  normalizeForMatch,
  stripLeadingCode,
  stripTrailingParenthetical,
  type ParsedConteudoTopic,
} from "@/features/concursos/conteudoParser";

const ITEM_CITATION_RE =
  /(?:itens?|item)\s+((?:\d+(?:\.\d+)*(?:\s*[–-]\s*\d+(?:\.\d+)*)?)(?:(?:\s*,\s*|\s+e\s+)(?:\d+(?:\.\d+)*(?:\s*[–-]\s*\d+(?:\.\d+)*)?))*)/gi;
const RANGE_TOKEN_RE = /^(\d+(?:\.\d+)*)\s*[–-]\s*(\d+(?:\.\d+)*)$/;
const SINGLE_NUM_RE = /^\d+(?:\.\d+)*$/;

const parseVersion = (code: string) =>
  code.split(".").map((p) => Number.parseInt(p, 10));

function compareVersions(a: number[], b: number[]): number {
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function extractCitedRanges(
  assunto: AssuntoMatchSource,
): Array<[string, string]> {
  const firstDescLine = (assunto.descricao ?? "").split(/\r?\n/)[0] ?? "";
  const haystack = `${assunto.titulo} | ${firstDescLine}`;
  const ranges: Array<[string, string]> = [];

  ITEM_CITATION_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = ITEM_CITATION_RE.exec(haystack)) !== null) {
    const tokens = (m[1] ?? "").replace(/\s+e\s+/gi, ",").split(",");
    for (const rawTok of tokens) {
      const token = rawTok.trim().replace(/\.$/, "");
      const rangeMatch = token.match(RANGE_TOKEN_RE);
      if (rangeMatch) ranges.push([rangeMatch[1]!, rangeMatch[2]!]);
      else if (SINGLE_NUM_RE.test(token)) ranges.push([token, token]);
    }
  }
  return ranges;
}

export function codeMatchesCitedRanges(
  topicCode: string,
  ranges: Array<[string, string]>,
): boolean {
  if (ranges.length === 0) return false;
  const clean = topicCode.replace(/\s+/g, "");
  const rangeMatch = clean.match(RANGE_TOKEN_RE);
  const startStr = rangeMatch ? rangeMatch[1]! : clean;
  const endStr = rangeMatch ? rangeMatch[2]! : clean;
  if (!SINGLE_NUM_RE.test(startStr) || !SINGLE_NUM_RE.test(endStr)) return false;

  const tStart = parseVersion(startStr);
  const tEnd = parseVersion(endStr);
  const isSingleMajor =
    !rangeMatch && tStart.length === 1 && Number.isFinite(tStart[0]);

  return ranges.some(([cStartStr, cEndStr]) => {
    const cStart = parseVersion(cStartStr);
    const cEnd = parseVersion(cEndStr);
    if (isSingleMajor) return tStart[0]! >= cStart[0]! && tStart[0]! <= cEnd[0]!;
    return (
      compareVersions(tStart, cEnd) <= 0 && compareVersions(tEnd, cStart) >= 0
    );
  });
}

export function textMatchesAssunto(
  candidateText: string,
  normAssuntoTitle: string,
  assuntoWords: Set<string>,
): boolean {
  const normCandidate = normalizeForMatch(candidateText);
  if (!normCandidate || !normAssuntoTitle) return false;

  const candidateWords = getSignificantWords(normCandidate);
  const shorterLen = Math.min(normCandidate.length, normAssuntoTitle.length);
  const minPhraseLen =
    candidateWords.size === 1 && normCandidate.split(" ").length === 1 ? 5 : 6;
  if (
    shorterLen >= minPhraseLen &&
    (containsWholePhrase(normAssuntoTitle, normCandidate) ||
      containsWholePhrase(normCandidate, normAssuntoTitle))
  ) {
    return true;
  }

  if (candidateWords.size === 0 || assuntoWords.size === 0) return false;

  let overlap = 0;
  let lastWord = "";
  for (const w of candidateWords) {
    if (assuntoWords.has(w)) {
      overlap += 1;
      lastWord = w;
    }
  }
  if (overlap === 0) return false;

  const minSize = Math.min(candidateWords.size, assuntoWords.size);
  return (
    (overlap >= 2 && overlap / minSize >= 0.5) ||
    (minSize === 1 && lastWord.length >= 7)
  );
}

export function matchTopicToAssuntos<TAssunto extends AssuntoMatchSource>(
  topic: ParsedConteudoTopic,
  assuntos: TAssunto[],
): TAssunto[] {
  if (assuntos.length === 0) return [];
  const matched = new Map<string, TAssunto>();
  const candidateTexts = [topic.text, ...topic.subitems.map(stripLeadingCode)];

  for (const assunto of assuntos) {
    if (
      topic.code &&
      codeMatchesCitedRanges(topic.code, extractCitedRanges(assunto))
    ) {
      matched.set(assunto.id, assunto);
      continue;
    }
    const normTitle = normalizeForMatch(
      stripTrailingParenthetical(assunto.titulo),
    );
    const assuntoWords = getSignificantWords(normTitle);
    if (
      candidateTexts.some((txt) =>
        textMatchesAssunto(txt, normTitle, assuntoWords),
      )
    ) {
      matched.set(assunto.id, assunto);
    }
  }
  return Array.from(matched.values()).sort(compareAssuntos);
}
