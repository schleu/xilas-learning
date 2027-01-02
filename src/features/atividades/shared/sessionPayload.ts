import type { SaveCompletedSessionInput } from "@/data/sessions";
import type { SessaoEncerramentoMotivo } from "@/types/database";
import {
  getPredominantNivel,
  type ActivityAdapter,
  type ActivitySessionSummary,
  type RecordedAnswer,
  type ReviewEntry,
  type SessionConfig,
  type SessionItemBase,
} from "./activitySessionTypes";
import { calculateAccuracyRate } from "./scoring";

export function buildSessionPayloadAndDraft<
  TItem extends SessionItemBase,
  TAnswer,
>({
  adapter,
  config,
  items,
  answersMap,
  motivo,
  startedAtMs,
}: {
  adapter: ActivityAdapter<TItem, TAnswer>;
  config: SessionConfig;
  items: TItem[];
  answersMap: Record<string, RecordedAnswer<TItem, TAnswer>>;
  motivo: SessaoEncerramentoMotivo;
  startedAtMs: number;
}): {
  payload: SaveCompletedSessionInput;
  draft: ActivitySessionSummary;
} {
  const recordedList = items
    .map((item) => answersMap[item.id])
    .filter((v): v is RecordedAnswer<TItem, TAnswer> => Boolean(v));

  const totalAcertos = recordedList.filter((r) => r.acertou).length;
  const pontuacaoTotal = recordedList.reduce(
    (sum, r) => sum + r.pontosGanhos,
    0,
  );
  const duracaoSegundos = Math.max(
    0,
    Math.round((Date.now() - startedAtMs) / 1000),
  );
  const nivelPredominante = getPredominantNivel(
    items,
    config.niveis[0] ?? "iniciante",
  );

  const reviewEntries: ReviewEntry[] = recordedList.map((r) =>
    adapter.toReviewEntry(
      r.item,
      r.rawAnswer,
      {
        acertou: r.acertou,
        respostaUsuario: r.respostaUsuario,
        scorePercentual: r.scorePercentual,
        feedback: r.feedback,
      },
      r.pontosGanhos,
    ),
  );

  const inferredAssuntoId =
    config.assuntoId ??
    (config.assuntoIds?.length === 1 ? config.assuntoIds[0] : null);

  const payload: SaveCompletedSessionInput = {
    id:
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : undefined,
    user_id: config.userId,
    materia_id: config.materiaId,
    assunto_id: inferredAssuntoId ?? null,
    tipo: adapter.tipo,
    nivel: nivelPredominante,
    pontuacao_modo:
      adapter.tipo === "simulado" ? "sem_tempo" : config.pontuacaoModo,
    origem: config.origem ?? "livre",
    config: {
      quantidade: config.quantidade ?? items.length,
      niveis: config.niveis,
      embaralhar: Boolean(config.embaralhar),
      assunto_ids: config.assuntoIds ?? [],
      ...(config.materiaIds?.length ? { materia_ids: config.materiaIds } : {}),
      ...(config.priorizar ? { priorizar: config.priorizar } : {}),
      ...(config.extra ?? {}),
    },
    total_itens: items.length,
    itens_respondidos: recordedList.length,
    total_acertos: totalAcertos,
    pontuacao_total: pontuacaoTotal,
    duracao_segundos: duracaoSegundos,
    encerramento_motivo: motivo,
    answers: recordedList.map((r) => ({
      item_ref_id: r.item.id,
      assunto_id: r.item.assunto_id ?? inferredAssuntoId ?? null,
      item_tipo: adapter.itemTipo,
      ordem: r.ordem,
      resposta_usuario: r.respostaUsuario,
      acertou: r.acertou,
      score_percentual: r.scorePercentual,
      tempo_gasto_ms: r.tempoGastoMs,
      pontos_ganhos: r.pontosGanhos,
      ai_feedback: r.feedback,
    })),
  };

  const draft: ActivitySessionSummary = {
    sessionId: null,
    totalItens: items.length,
    itensRespondidos: recordedList.length,
    totalAcertos,
    taxaAcerto: calculateAccuracyRate(totalAcertos, items.length),
    pontuacaoTotal,
    duracaoSegundos,
    motivo,
    saveError: null,
    reviewEntries,
  };

  return { payload, draft };
}
