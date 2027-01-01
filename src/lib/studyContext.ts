import type { Assunto, StudyReference } from "@/types/database";

export function hasAssuntoStudyContent(
  assunto: Pick<Assunto, "resumo" | "conteudo_completo"> | null | undefined,
): boolean {
  if (!assunto) return false;
  return (
    Boolean(assunto.resumo?.trim()) ||
    Boolean(assunto.conteudo_completo?.trim())
  );
}

function truncateCleanly(text: string, limit: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= limit) return trimmed;
  return `${trimmed.slice(0, Math.max(0, limit)).trimEnd()}\n[... conteúdo truncado ...]`;
}

export function formatStudyContextPreview(
  ctx: {
    resumo?: string | null;
    conteudo_completo?: string | null;
    referencias?: StudyReference[] | null;
  },
  maxChars = 8000,
): string {
  const resumo = (ctx.resumo ?? "").trim();
  const conteudo = (ctx.conteudo_completo ?? "").trim();
  const refs = Array.isArray(ctx.referencias)
    ? ctx.referencias
        .filter((r) => r && typeof r.titulo === "string" && r.titulo.trim())
        .slice(0, 6)
    : [];

  if (!resumo && !conteudo && refs.length === 0) {
    return "";
  }

  const refLines = refs.map((r) => {
    const tipo = r.tipo ? `[${r.tipo}] ` : "";
    const autor = r.autor_ou_orgao?.trim() ? ` (${r.autor_ou_orgao.trim()})` : "";
    return `- ${tipo}${r.titulo.trim()}${autor}`;
  });
  const refsBlock =
    refLines.length > 0 ? `Referências:\n${refLines.join("\n")}` : "";

  const header = "=== MATERIAL DE ESTUDO DO ASSUNTO (BASE DE REFERÊNCIA) ===";
  const remainingAfterHeader = Math.max(
    200,
    maxChars - header.length - refsBlock.length - 64,
  );

  const sections: string[] = [header];

  if (resumo) {
    const resumoBudget = conteudo
      ? Math.floor(remainingAfterHeader * 0.35)
      : remainingAfterHeader;
    sections.push(`Resumo:\n${truncateCleanly(resumo, resumoBudget)}`);
  }

  if (conteudo) {
    const usedForResumo = resumo
      ? Math.min(resumo.length, Math.floor(remainingAfterHeader * 0.35))
      : 0;
    const conteudoBudget = Math.max(150, remainingAfterHeader - usedForResumo);
    sections.push(
      `Conteúdo completo:\n${truncateCleanly(conteudo, conteudoBudget)}`,
    );
  }

  if (refsBlock) {
    sections.push(refsBlock);
  }

  return sections.join("\n\n");
}
