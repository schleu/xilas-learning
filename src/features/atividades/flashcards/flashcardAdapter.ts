import { listAssuntosByIds } from "@/data/assuntos";
import { listFlashcards, listItemReviewStats } from "@/data/itens";
import type {
  ActivityAdapter,
  PriorizacaoModo,
  SessionConfig,
} from "@/features/atividades/shared/activitySessionTypes";
import type { Flashcard } from "@/types/database";

export interface FlashcardSessionItem extends Flashcard {
  assunto_titulo: string;
}

export async function applyPrioritization<T extends { id: string }>(
  items: T[],
  userId: string,
  materiaId: string | undefined,
  priorizar: PriorizacaoModo | undefined,
): Promise<T[]> {
  if (!priorizar || priorizar === "nenhum" || items.length === 0) return items;
  const stats = await listItemReviewStats(userId, materiaId);
  if (priorizar === "nunca_vistos") {
    return [...items].sort((a, b) => {
      const aSeen = stats.has(a.id) ? 1 : 0;
      const bSeen = stats.has(b.id) ? 1 : 0;
      return aSeen - bSeen;
    });
  }
  return [...items].sort((a, b) => {
    const aErr = stats.get(a.id)?.total_erros ?? 0;
    const bErr = stats.get(b.id)?.total_erros ?? 0;
    return bErr - aErr;
  });
}

export const flashcardAdapter: ActivityAdapter<FlashcardSessionItem, boolean> = {
  tipo: "flashcard",
  itemTipo: "flashcard",
  async loadItems(config: SessionConfig): Promise<FlashcardSessionItem[]> {
    const ids = config.extra?.itemIds as string[] | undefined;
    const raw = await listFlashcards({
      materiaId: ids?.length ? undefined : config.materiaId,
      niveis: ids?.length ? undefined : config.niveis,
      assuntoIds: ids?.length ? undefined : config.assuntoIds,
      ids,
    });
    const assuntoIds = Array.from(new Set(raw.map((c) => c.assunto_id)));
    const assuntos = await listAssuntosByIds(assuntoIds);
    const titleMap = new Map(assuntos.map((a) => [a.id, a.titulo]));
    const enriched = raw.map((c) => ({
      ...c,
      assunto_titulo: titleMap.get(c.assunto_id) ?? "Assunto",
    }));
    return applyPrioritization(
      enriched,
      config.userId,
      ids?.length ? undefined : config.materiaId,
      config.priorizar,
    );
  },
  async evaluate(_item, acertou) {
    return {
      acertou,
      respostaUsuario: acertou ? "Dominei" : "Revisar",
    };
  },
  toReviewEntry(item, _answer, evaluated, pontosGanhos) {
    return {
      itemId: item.id,
      titulo: item.assunto_titulo,
      respostaUsuario: evaluated.respostaUsuario,
      gabarito: item.topicos.join(" • "),
      acertou: evaluated.acertou,
      pontosGanhos,
    };
  },
};
