import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

export interface StudyContextReference {
  titulo: string;
  tipo?: string;
  autor_ou_orgao?: string;
  url?: string;
  observacao?: string;
}

export interface StudyContextData {
  resumo?: string | null;
  conteudo_completo?: string | null;
  referencias?: StudyContextReference[] | null;
}

function truncateCleanly(text: string, limit: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= limit) return trimmed;
  return `${trimmed.slice(0, Math.max(0, limit)).trimEnd()}\n[... conteúdo truncado ...]`;
}

export function formatStudyContextForPrompt(
  ctx: StudyContextData,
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

export async function fetchAssuntoStudyContext(
  supabase: SupabaseClient,
  assuntoId?: string,
  fallback?: StudyContextData,
): Promise<StudyContextData> {
  const safeFallback: StudyContextData = fallback ?? {};
  if (!assuntoId) return safeFallback;

  try {
    const { data, error } = await supabase
      .from("assuntos")
      .select("resumo, conteudo_completo, referencias")
      .eq("id", assuntoId)
      .maybeSingle();

    if (error || !data) {
      return safeFallback;
    }

    const dbResumo =
      typeof data.resumo === "string" && data.resumo.trim()
        ? data.resumo
        : undefined;
    const dbConteudo =
      typeof data.conteudo_completo === "string" &&
      data.conteudo_completo.trim()
        ? data.conteudo_completo
        : undefined;
    const dbRefs =
      Array.isArray(data.referencias) && data.referencias.length > 0
        ? (data.referencias as StudyContextReference[])
        : undefined;

    return {
      resumo: dbResumo ?? safeFallback.resumo ?? "",
      conteudo_completo: dbConteudo ?? safeFallback.conteudo_completo ?? "",
      referencias: dbRefs ?? safeFallback.referencias ?? [],
    };
  } catch {
    return safeFallback;
  }
}
