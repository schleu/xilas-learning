export {
  saveCompletedSession,
  type SaveCompletedSessionInput,
  type SessionAnswerInput,
} from "@/lib/sessions";

import { supabase } from "@/lib/supabase";
import type {
  ActivitySession,
  AtividadeTipo,
  SessaoEncerramentoMotivo,
} from "@/types/database";

export async function listUserSessions(
  limit = 50,
): Promise<ActivitySession[]> {
  const { data, error } = await supabase
    .from("activity_sessions")
    .select("*")
    .order("iniciada_em", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as ActivitySession[];
}

export async function getLastEquivalentSession(
  userId: string,
  tipo: AtividadeTipo,
  materiaId: string,
  excludeSessionId?: string | null,
): Promise<{
  id: string;
  total_itens: number;
  total_acertos: number;
  pontuacao_total: number;
  encerramento_motivo: SessaoEncerramentoMotivo | null;
} | null> {
  let query = supabase
    .from("activity_sessions")
    .select("id, total_itens, total_acertos, pontuacao_total, encerramento_motivo")
    .eq("user_id", userId)
    .eq("tipo", tipo)
    .eq("materia_id", materiaId)
    .not("encerrada_em", "is", null)
    .order("encerrada_em", { ascending: false })
    .limit(2);

  if (excludeSessionId) {
    query = query.neq("id", excludeSessionId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data?.[0] ?? null) as {
    id: string;
    total_itens: number;
    total_acertos: number;
    pontuacao_total: number;
    encerramento_motivo: SessaoEncerramentoMotivo | null;
  } | null;
}

export async function getLastAbandonedSession(
  userId: string,
): Promise<{
  id: string;
  tipo: AtividadeTipo;
  materia_id: string;
  assunto_id: string | null;
  total_itens: number;
  itens_respondidos: number;
  encerrada_em: string;
} | null> {
  const { data, error } = await supabase
    .from("activity_sessions")
    .select(
      "id, tipo, materia_id, assunto_id, total_itens, itens_respondidos, encerrada_em",
    )
    .eq("user_id", userId)
    .eq("encerramento_motivo", "abandonado")
    .order("encerrada_em", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data as {
    id: string;
    tipo: AtividadeTipo;
    materia_id: string;
    assunto_id: string | null;
    total_itens: number;
    itens_respondidos: number;
    encerrada_em: string;
  } | null;
}
