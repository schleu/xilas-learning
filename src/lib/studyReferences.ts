import { isSafeHttpUrl } from "@/lib/url";
import type { StudyReference, StudyReferenceTipo } from "@/types/database";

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
