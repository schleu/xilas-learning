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

export function normalizeExamText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface DetectedExamSection {
  header: string;
  matchedMateriaId: string | null;
  matchedMateriaNome: string | null;
  content: string;
}

export function matchMateriaByName(
  candidate: string,
  materias: Array<{ id: string; nome: string }>,
): { id: string; nome: string } | null {
  const normCand = normalizeExamText(candidate);
  if (!normCand) return null;

  for (const m of materias) {
    const normM = normalizeExamText(m.nome);
    if (!normM) continue;
    if (
      normM === normCand ||
      normCand.includes(normM) ||
      normM.includes(normCand)
    ) {
      return m;
    }
  }
  return null;
}

export function detectExamSections(
  rawText: string,
  materias: Array<{ id: string; nome: string }>,
): DetectedExamSection[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const normalizedUserMaterias = materias.map((m) => normalizeExamText(m.nome));

  const isSectionHeader = (line: string): boolean => {
    if (line.length < 4 || line.length > 90) return false;
    const norm = normalizeExamText(line);
    if (!norm) return false;
    if (
      KNOWN_DISCIPLINE_HEADERS.some(
        (h) => norm === h || norm.startsWith(`${h} `),
      )
    ) {
      return true;
    }
    if (normalizedUserMaterias.some((m) => m && norm === m)) {
      return true;
    }
    return false;
  };

  const sections: DetectedExamSection[] = [];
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
