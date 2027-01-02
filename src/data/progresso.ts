import { supabase } from "@/lib/supabase";
import type { AssuntoProgresso, AssuntoStatus } from "@/types/database";

export async function listAssuntoProgressoByIds(
  userId: string,
  assuntoIds: string[],
): Promise<AssuntoProgresso[]> {
  if (assuntoIds.length === 0) return [];
  const { data, error } = await supabase
    .from("assunto_progresso")
    .select("*")
    .eq("user_id", userId)
    .in("assunto_id", assuntoIds);
  if (error) throw error;
  return (data ?? []) as AssuntoProgresso[];
}

export async function listAllAssuntoProgresso(
  userId: string,
): Promise<AssuntoProgresso[]> {
  const { data, error } = await supabase
    .from("assunto_progresso")
    .select("*")
    .eq("user_id", userId);
  if (error) throw error;
  return (data ?? []) as AssuntoProgresso[];
}

export interface UpsertAssuntoProgressoInput {
  userId: string;
  assuntoId: string;
  status: AssuntoStatus;
  estudado_em: string | null;
  ultima_revisao_em: string | null;
  revisoes_count: number;
  proxima_revisao_em: string | null;
  notas?: string | null;
}

export async function upsertAssuntoProgresso(
  input: UpsertAssuntoProgressoInput,
): Promise<AssuntoProgresso> {
  const payload = {
    user_id: input.userId,
    assunto_id: input.assuntoId,
    status: input.status,
    estudado_em: input.estudado_em,
    ultima_revisao_em: input.ultima_revisao_em,
    revisoes_count: input.revisoes_count,
    proxima_revisao_em: input.proxima_revisao_em,
    ...(input.notas !== undefined ? { notas: input.notas } : {}),
  };

  const { data, error } = await supabase
    .from("assunto_progresso")
    .upsert(payload, { onConflict: "user_id,assunto_id" })
    .select("*")
    .single();
  if (error) throw error;
  return data as AssuntoProgresso;
}

export async function getStudiedCountByMateria(
  userId: string,
): Promise<Record<string, number>> {
  const [progRes, assRes] = await Promise.all([
    supabase
      .from("assunto_progresso")
      .select("assunto_id, status")
      .eq("user_id", userId)
      .in("status", ["estudado", "revisado"]),
    supabase.from("assuntos").select("id, materia_id"),
  ]);

  if (progRes.error) throw progRes.error;
  if (assRes.error) throw assRes.error;

  const materiaByAssunto = new Map<string, string>();
  for (const a of assRes.data ?? []) {
    materiaByAssunto.set(a.id as string, a.materia_id as string);
  }

  const counts: Record<string, number> = {};
  for (const p of progRes.data ?? []) {
    const mid = materiaByAssunto.get(p.assunto_id as string);
    if (!mid) continue;
    counts[mid] = (counts[mid] ?? 0) + 1;
  }
  return counts;
}
