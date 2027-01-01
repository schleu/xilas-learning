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
