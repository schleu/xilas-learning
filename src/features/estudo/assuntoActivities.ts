import { isObjectiveQuestaoTipo } from "@/features/atividades/shared/questaoOptions";
import {
  ALL_ATIVIDADE_NIVEIS,
  ASSUNTO_ACTIVITY_ENTRIES,
  type AssuntoAtividadeTipo,
} from "@/lib/activityCatalog";
import type {
  AtividadeNivel,
  AtividadeTipo,
  Flashcard,
  Flipcard,
  Questao,
} from "@/types/database";

export interface AssuntoActivityRow {
  tipo: AssuntoAtividadeTipo;
  label: string;
  routeSlug: string;
  nivel: AtividadeNivel;
  count: number;
}

export function buildItemCountsMap({
  flashcards,
  flipcards,
  questoes,
}: {
  flashcards: Pick<Flashcard, "assunto_id" | "nivel">[];
  flipcards: Pick<Flipcard, "assunto_id" | "nivel">[];
  questoes: Pick<Questao, "assunto_id" | "tipo" | "nivel">[];
}): Map<string, number> {
  const map = new Map<string, number>();
  const bump = (
    assuntoId: string | null,
    tipo: AssuntoAtividadeTipo,
    nivel: AtividadeNivel,
  ) => {
    if (!assuntoId) return;
    const key = `${assuntoId}:${tipo}:${nivel}`;
    map.set(key, (map.get(key) ?? 0) + 1);
  };

  for (const fc of flashcards) bump(fc.assunto_id, "flashcard", fc.nivel);
  for (const fl of flipcards) bump(fl.assunto_id, "flipcard", fl.nivel);
  for (const q of questoes) {
    bump(
      q.assunto_id,
      isObjectiveQuestaoTipo(q.tipo) ? "quiz" : "quiz_escrito",
      q.nivel,
    );
  }
  return map;
}

export function buildAssuntoActivityRows(
  assuntoId: string,
  countsMap: ReadonlyMap<string, number>,
  enabledActivities: AtividadeTipo[],
): { rows: AssuntoActivityRow[]; totalCount: number } {
  const rows: AssuntoActivityRow[] = [];
  let totalCount = 0;

  for (const entry of ASSUNTO_ACTIVITY_ENTRIES) {
    if (!enabledActivities.includes(entry.tipo)) continue;
    const tipo = entry.tipo as AssuntoAtividadeTipo;
    let foundAny = false;

    for (const nivel of ALL_ATIVIDADE_NIVEIS) {
      const count = countsMap.get(`${assuntoId}:${tipo}:${nivel}`) ?? 0;
      if (count > 0) {
        rows.push({
          tipo,
          label: entry.shortLabel,
          routeSlug: entry.slug,
          nivel,
          count,
        });
        totalCount += count;
        foundAny = true;
      }
    }

    if (!foundAny) {
      rows.push({
        tipo,
        label: entry.shortLabel,
        routeSlug: entry.slug,
        nivel: "iniciante",
        count: 0,
      });
    }
  }

  return { rows, totalCount };
}
