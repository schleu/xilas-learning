import { supabase } from "@/lib/supabase";
import type {
  AtividadeNivel,
  AtividadeTipo,
  ItemTipo,
  PontuacaoModo,
  SessaoEncerramentoMotivo,
  SessaoOrigem,
} from "@/types/database";

export interface SessionAnswerInput {
  item_ref_id: string;
  assunto_id?: string | null;
  item_tipo?: ItemTipo | null;
  ordem: number;
  resposta_usuario: string | null;
  acertou: boolean;
  score_percentual?: number | null;
  tempo_gasto_ms?: number | null;
  pontos_ganhos: number;
  ai_feedback?: string | null;
}

export interface SaveCompletedSessionInput {
  id?: string;
  user_id: string;
  materia_id: string;
  assunto_id?: string | null;
  tipo: AtividadeTipo;
  nivel: AtividadeNivel;
  pontuacao_modo: PontuacaoModo;
  origem?: SessaoOrigem;
  config: Record<string, unknown>;
  total_itens: number;
  itens_respondidos: number;
  total_acertos: number;
  pontuacao_total: number;
  duracao_segundos: number;
  encerramento_motivo: SessaoEncerramentoMotivo;
  encerrada_em?: string;
  answers: SessionAnswerInput[];
}

export async function saveCompletedSession(
  input: SaveCompletedSessionInput,
): Promise<string> {
  const sessionId = input.id ?? crypto.randomUUID();
  const sessionPayload = {
    id: sessionId,
    materia_id: input.materia_id,
    assunto_id: input.assunto_id ?? null,
    tipo: input.tipo,
    nivel: input.nivel,
    pontuacao_modo: input.pontuacao_modo,
    origem: input.origem ?? "livre",
    config: input.config,
    total_itens: input.total_itens,
    itens_respondidos: input.itens_respondidos,
    total_acertos: input.total_acertos,
    pontuacao_total: input.pontuacao_total,
    duracao_segundos: Math.max(0, Math.round(input.duracao_segundos)),
    encerramento_motivo: input.encerramento_motivo,
    encerrada_em: input.encerrada_em ?? new Date().toISOString(),
  };

  const answersPayload = input.answers.map((ans) => ({
    item_ref_id: ans.item_ref_id,
    assunto_id: ans.assunto_id ?? null,
    item_tipo: ans.item_tipo ?? null,
    ordem: ans.ordem,
    resposta_usuario: ans.resposta_usuario,
    acertou: ans.acertou,
    score_percentual: ans.score_percentual ?? null,
    tempo_gasto_ms: ans.tempo_gasto_ms ?? null,
    pontos_ganhos: ans.pontos_ganhos,
    ai_feedback: ans.ai_feedback ?? null,
  }));

  const { data, error } = await supabase.rpc("save_completed_session", {
    p_session: sessionPayload,
    p_answers: answersPayload,
  });

  if (error || !data) {
    throw error ?? new Error("Não foi possível salvar a sessão.");
  }

  return data as string;
}
