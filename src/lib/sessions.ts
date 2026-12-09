import { supabase } from "@/lib/supabase";
import type {
  AtividadeNivel,
  AtividadeTipo,
  PontuacaoModo,
  SessaoEncerramentoMotivo,
} from "@/types/database";

export interface SessionAnswerInput {
  item_ref_id: string;
  ordem: number;
  resposta_usuario: string | null;
  acertou: boolean;
  score_percentual?: number | null;
  tempo_gasto_ms?: number | null;
  pontos_ganhos: number;
  ai_feedback?: string | null;
}

export interface SaveCompletedSessionInput {
  user_id: string;
  materia_id: string;
  tipo: AtividadeTipo;
  nivel: AtividadeNivel;
  pontuacao_modo: PontuacaoModo;
  config: Record<string, unknown>;
  total_itens: number;
  itens_respondidos: number;
  total_acertos: number;
  pontuacao_total: number;
  duracao_segundos: number;
  encerramento_motivo: SessaoEncerramentoMotivo;
  answers: SessionAnswerInput[];
}

export async function saveCompletedSession(
  input: SaveCompletedSessionInput,
): Promise<string> {
  const { data: session, error: sessionErr } = await supabase
    .from("activity_sessions")
    .insert({
      user_id: input.user_id,
      materia_id: input.materia_id,
      tipo: input.tipo,
      nivel: input.nivel,
      pontuacao_modo: input.pontuacao_modo,
      config: input.config,
      total_itens: input.total_itens,
      itens_respondidos: input.itens_respondidos,
      total_acertos: input.total_acertos,
      pontuacao_total: input.pontuacao_total,
      duracao_segundos: Math.max(0, Math.round(input.duracao_segundos)),
      encerramento_motivo: input.encerramento_motivo,
      encerrada_em: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (sessionErr || !session) {
    throw sessionErr ?? new Error("Não foi possível salvar a sessão.");
  }

  if (input.answers.length > 0) {
    const rows = input.answers.map((ans) => ({
      session_id: session.id,
      user_id: input.user_id,
      item_ref_id: ans.item_ref_id,
      ordem: ans.ordem,
      resposta_usuario: ans.resposta_usuario,
      acertou: ans.acertou,
      score_percentual: ans.score_percentual ?? null,
      tempo_gasto_ms: ans.tempo_gasto_ms ?? null,
      pontos_ganhos: ans.pontos_ganhos,
      ai_feedback: ans.ai_feedback ?? null,
    }));

    const { error: answersErr } = await supabase
      .from("activity_answers")
      .insert(rows);

    if (answersErr) {
      throw answersErr;
    }
  }

  return session.id as string;
}
