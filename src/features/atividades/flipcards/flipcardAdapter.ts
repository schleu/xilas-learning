import { listFlipcards } from "@/data/itens";
import { applyPrioritization } from "@/features/atividades/flashcards/flashcardAdapter";
import type {
  ActivityAdapter,
  SessionConfig,
} from "@/features/atividades/shared/activitySessionTypes";
import type { Flipcard } from "@/types/database";

export const flipcardAdapter: ActivityAdapter<Flipcard, boolean> = {
  tipo: "flipcard",
  itemTipo: "flipcard",
  async loadItems(config: SessionConfig): Promise<Flipcard[]> {
    const ids = config.extra?.itemIds as string[] | undefined;
    const raw = await listFlipcards({
      materiaId: ids?.length ? undefined : config.materiaId,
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
  async evaluate(_item, acertou) {
    return {
      acertou,
      respostaUsuario: acertou ? "Acertei" : "Errei",
    };
  },
  toReviewEntry(item, _answer, evaluated, pontosGanhos) {
    return {
      itemId: item.id,
      titulo: item.pergunta,
      respostaUsuario: evaluated.respostaUsuario,
      gabarito: item.resposta,
      acertou: evaluated.acertou,
      pontosGanhos,
    };
  },
};
