import { listQuestoes } from "@/data/itens";
import type {
  ActivityAdapter,
  SessionConfig,
} from "@/features/atividades/shared/activitySessionTypes";
import {
  formatQuestaoOpcao,
  OBJECTIVE_QUESTAO_TIPOS,
} from "@/features/atividades/shared/questaoOptions";
import type { Questao, QuizOpcao } from "@/types/database";

export const simuladoAdapter: ActivityAdapter<Questao, QuizOpcao> = {
  tipo: "simulado",
  itemTipo: "questao",
  async loadItems(config: SessionConfig): Promise<Questao[]> {
    const materiaIds =
      config.materiaIds && config.materiaIds.length > 0
        ? config.materiaIds
        : [config.materiaId];
    return listQuestoes({
      materiaIds,
      tipos: OBJECTIVE_QUESTAO_TIPOS,
      niveis: config.niveis,
      assuntoIds: config.assuntoIds,
    });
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
