import { listQuestoes } from "@/data/itens";
import { applyPrioritization } from "@/features/atividades/flashcards/flashcardAdapter";
import type {
  ActivityAdapter,
  SessionConfig,
} from "@/features/atividades/shared/activitySessionTypes";
import { evaluateWrittenAnswer } from "@/lib/edgeFunctions";
import type { Questao } from "@/types/database";

export const quizEscritoAdapter: ActivityAdapter<Questao, string> = {
  tipo: "quiz_escrito",
  itemTipo: "questao",
  async loadItems(config: SessionConfig): Promise<Questao[]> {
    const ids = config.extra?.itemIds as string[] | undefined;
    const raw = await listQuestoes({
      materiaId: ids?.length ? undefined : config.materiaId,
      tipo: "escrita",
      niveis: ids?.length ? undefined : config.niveis,
      assuntoIds: ids?.length ? undefined : config.assuntoIds,
      ids,
    });
    return applyPrioritization(
      raw,
      config.userId,
      ids?.length ? undefined : config.materiaId,
      config.priorizar,
    );
  },
  async evaluate(item, userAnswer) {
    const result = await evaluateWrittenAnswer({
      enunciado: item.enunciado,
      resposta_esperada: item.resposta_esperada ?? "",
      resposta_usuario: userAnswer.trim(),
      assunto_id: item.assunto_id ?? undefined,
      nivel: item.nivel,
    });
    return {
      acertou: result.acertou,
      respostaUsuario: userAnswer.trim(),
      scorePercentual: result.score_percentual,
      feedback: `Nota IA: ${result.score_percentual}% (${result.veredito}) — ${result.feedback}`,
    };
  },
  toReviewEntry(item, _answer, evaluated, pontosGanhos) {
    return {
      itemId: item.id,
      titulo: item.enunciado,
      respostaUsuario: evaluated.respostaUsuario,
      gabarito: item.resposta_esperada ?? "",
      explicacao: evaluated.feedback,
      acertou: evaluated.acertou,
      pontosGanhos,
    };
  },
};
