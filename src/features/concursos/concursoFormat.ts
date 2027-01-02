import type { Concurso, ConcursoStatus } from "@/types/database";

export const CONCURSO_STATUS_LABELS: Record<ConcursoStatus, string> = {
  rumor: "Rumor",
  previsto: "Previsto",
  edital_publicado: "Edital publicado",
  inscricoes_abertas: "Inscrições abertas",
  em_andamento: "Em andamento",
  arquivado: "Arquivado",
};

export function isConcursoArquivado(
  concurso: Pick<Concurso, "status">,
): boolean {
  return concurso.status === "arquivado";
}

export function formatConcursoVagas(
  concurso: Pick<Concurso, "vagas_resumo" | "vagas_imediatas" | "vagas_cr">,
): string {
  const resumo = concurso.vagas_resumo?.trim();
  if (resumo) return resumo;

  const imediatas = concurso.vagas_imediatas ?? null;
  const cr = concurso.vagas_cr ?? null;
  if (imediatas !== null && cr !== null && cr > 0) {
    return `${imediatas} + ${cr} CR`;
  }
  if (imediatas !== null) {
    return `${imediatas}`;
  }
  if (cr !== null && cr > 0) {
    return `${cr} CR`;
  }
  return "-";
}

export function formatConcursoCurrency(value: number | null): string {
  if (value === null || value === undefined) return "-";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function formatConcursoDate(dateStr: string | null): string {
  if (!dateStr) return "-";
  const [y, m, d] = dateStr.split("-");
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

export function formatPeriodoInscricao(
  inicio: string | null,
  fim: string | null,
): string {
  if (inicio && fim) {
    return `${formatConcursoDate(inicio)} até ${formatConcursoDate(fim)}`;
  }
  if (fim) return `Até ${formatConcursoDate(fim)}`;
  if (inicio) return `A partir de ${formatConcursoDate(inicio)}`;
  return "-";
}
