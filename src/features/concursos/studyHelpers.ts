import { parseAssuntosFromText } from "@/features/estudo/parseAssuntosList";
import type {
  Assunto,
  ConteudoProgramatico,
  Materia,
  StudyReference,
  StudyReferenceTipo,
} from "@/types/database";

const VALID_REF_TYPES: StudyReferenceTipo[] = [
  "lei",
  "livro",
  "artigo",
  "site",
  "edital",
  "outro",
];

export const STUDY_REFERENCE_LABELS: Record<StudyReferenceTipo, string> = {
  lei: "Lei / Norma",
  livro: "Livro",
  artigo: "Artigo",
  site: "Site oficial",
  edital: "Edital",
  outro: "Outro",
};

export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function normalizeStudyReferences(raw: unknown): StudyReference[] {
  if (!Array.isArray(raw)) return [];
  const result: StudyReference[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const titulo = typeof obj.titulo === "string" ? obj.titulo.trim() : "";
    if (!titulo) continue;

    const rawTipo =
      typeof obj.tipo === "string" ? obj.tipo.trim().toLowerCase() : "outro";
    const tipo: StudyReferenceTipo = VALID_REF_TYPES.includes(
      rawTipo as StudyReferenceTipo,
    )
      ? (rawTipo as StudyReferenceTipo)
      : "outro";

    const autor =
      typeof obj.autor_ou_orgao === "string" ? obj.autor_ou_orgao.trim() : "";
    const rawUrl = typeof obj.url === "string" ? obj.url.trim() : "";
    const url = isSafeHttpUrl(rawUrl) ? rawUrl : "";
    const observacao =
      typeof obj.observacao === "string" ? obj.observacao.trim() : "";

    result.push({
      titulo,
      tipo,
      autor_ou_orgao: autor,
      url,
      observacao,
    });
  }

  return result;
}

export function normalizeSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export interface StudyMateriaGroup {
  materia: Materia;
  assuntos: Assunto[];
}

export function filterConcursoStudyContent(
  groups: StudyMateriaGroup[],
  unlinkedConteudos: ConteudoProgramatico[],
  search: string,
): {
  groups: StudyMateriaGroup[];
  unlinkedConteudos: ConteudoProgramatico[];
} {
  const query = normalizeSearchText(search);
  if (!query) {
    return { groups, unlinkedConteudos };
  }

  const filteredGroups: StudyMateriaGroup[] = [];
  for (const group of groups) {
    const materiaMatches = normalizeSearchText(group.materia.nome).includes(
      query,
    );
    if (materiaMatches) {
      filteredGroups.push(group);
      continue;
    }

    const matchingAssuntos = group.assuntos.filter(
      (a) =>
        normalizeSearchText(a.titulo).includes(query) ||
        normalizeSearchText(a.descricao ?? "").includes(query),
    );
    if (matchingAssuntos.length > 0) {
      filteredGroups.push({
        materia: group.materia,
        assuntos: matchingAssuntos,
      });
    }
  }

  const filteredUnlinked = unlinkedConteudos.filter(
    (c) =>
      normalizeSearchText(c.titulo).includes(query) ||
      normalizeSearchText(c.descricao ?? "").includes(query),
  );

  return {
    groups: filteredGroups,
    unlinkedConteudos: filteredUnlinked,
  };
}

export function buildAssuntosFromConteudoProgramatico(item: {
  titulo: string;
  descricao: string | null;
}): Array<{ titulo: string; descricao: string }> {
  const titulo = item.titulo.trim();
  const descricao = (item.descricao ?? "").trim();

  if (descricao) {
    const groups = parseAssuntosFromText(descricao);
    const parsed = groups.flatMap((g) => g.assuntos);
    if (parsed.length >= 2) {
      return parsed;
    }
    if (
      parsed.length === 1 &&
      normalizeSearchText(parsed[0]!.titulo) !== normalizeSearchText(titulo)
    ) {
      return parsed;
    }
  }

  if (!titulo) return [];
  return [{ titulo, descricao: descricao || titulo }];
}
