import { listQuestoes } from "@/data/itens";
import { applyPrioritization } from "@/features/atividades/flashcards/flashcardAdapter";
import type {
  ActivityAdapter,
  SessionConfig,
} from "@/features/atividades/shared/activitySessionTypes";
import {
  formatQuestaoOpcao,
  OBJECTIVE_QUESTAO_TIPOS,
} from "@/features/atividades/shared/questaoOptions";
import type { Questao, QuizOpcao } from "@/types/database";

export const quizAdapter: ActivityAdapter<Questao, QuizOpcao> = {
  tipo: "quiz",
  itemTipo: "questao",
  async loadItems(config: SessionConfig): Promise<Questao[]> {
    const ids = config.extra?.itemIds as string[] | undefined;
    const raw = await listQuestoes({
      materiaId: ids?.length ? undefined : config.materiaId,
      tipos: OBJECTIVE_QUESTAO_TIPOS,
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
  async evaluate(item, selected) {
    return {
      acertou: selected === item.gabarito_opcao,
      respostaUsuario: selected,
    };
  },
  toReviewEntry(item, selected, evaluated, pontosGanhos) {
    return {
      itemId: item.id,
      titulo: item.enunciado,
      respostaUsuario: formatQuestaoOpcao(item, selected),
      gabarito: formatQuestaoOpcao(item, item.gabarito_opcao),
      explicacao: item.explicacao,
      acertou: evaluated.acertou,
      pontosGanhos,
    };
  },
};
