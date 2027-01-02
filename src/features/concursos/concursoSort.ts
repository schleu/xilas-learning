import type { Concurso } from "@/types/database";

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getBucket(c: Concurso, todayIso: string): number {
  if (c.status === "arquivado") {
    return 4; // Concurso arquivado (ex.: base de provas anteriores)
  }
  if (c.data_prova && c.data_prova >= todayIso) {
    return 0; // Próxima prova
  }
  if (!c.data_prova && c.data_inscricao_fim && c.data_inscricao_fim >= todayIso) {
    return 1; // Sem data de prova, mas com inscrição aberta/futura
  }
  if (!c.data_prova) {
    return 2; // Sem data de prova definida
  }
  return 3; // Prova já realizada
}

export function sortConcursosByUpcoming(
  concursos: Concurso[],
  todayIso: string = getLocalTodayIso(),
): Concurso[] {
  return [...concursos].sort((a, b) => {
    const bucketA = getBucket(a, todayIso);
    const bucketB = getBucket(b, todayIso);
    if (bucketA !== bucketB) return bucketA - bucketB;

    if (bucketA === 0) {
      const cmp = (a.data_prova ?? "").localeCompare(b.data_prova ?? "");
      if (cmp !== 0) return cmp;
    } else if (bucketA === 1) {
      const cmp = (a.data_inscricao_fim ?? "").localeCompare(
        b.data_inscricao_fim ?? "",
      );
      if (cmp !== 0) return cmp;
    } else if (bucketA === 2) {
      const cmp = (b.created_at ?? "").localeCompare(a.created_at ?? "");
      if (cmp !== 0) return cmp;
    } else if (bucketA === 3) {
      const cmp = (b.data_prova ?? "").localeCompare(a.data_prova ?? "");
      if (cmp !== 0) return cmp;
    } else if (bucketA === 4) {
      const cmp = (b.data_prova ?? "").localeCompare(a.data_prova ?? "");
      if (cmp !== 0) return cmp;
      const createdCmp = (b.created_at ?? "").localeCompare(a.created_at ?? "");
      if (createdCmp !== 0) return createdCmp;
    }

    return a.titulo.localeCompare(b.titulo, "pt-BR");
  });
}
