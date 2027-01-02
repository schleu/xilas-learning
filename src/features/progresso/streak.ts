import { addDaysToDateIso } from "@/features/progresso/assuntoProgress";

export interface StreakResult {
  atual: number;
  recorde: number;
}

/**
 * Calcula streak atual e recorde a partir de datas YYYY-MM-DD (únicas ou repetidas).
 * A sequência atual zera se nem hoje nem ontem foram dias ativos (Spec 08 CA-STAT-02).
 */
export function calculateStreak(
  activeDatesIso: string[],
  todayIso: string,
): StreakResult {
  const uniqueSorted = Array.from(
    new Set(activeDatesIso.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))),
  ).sort();

  if (uniqueSorted.length === 0) {
    return { atual: 0, recorde: 0 };
  }

  let recorde = 1;
  let currentRun = 1;

  for (let i = 1; i < uniqueSorted.length; i += 1) {
    const prev = uniqueSorted[i - 1]!;
    const curr = uniqueSorted[i]!;
    if (addDaysToDateIso(prev, 1) === curr) {
      currentRun += 1;
    } else {
      currentRun = 1;
    }
    if (currentRun > recorde) {
      recorde = currentRun;
    }
  }

  const lastActive = uniqueSorted[uniqueSorted.length - 1]!;
  const yesterdayIso = addDaysToDateIso(todayIso, -1);

  if (lastActive !== todayIso && lastActive !== yesterdayIso) {
    return { atual: 0, recorde };
  }

  let atual = 1;
  for (let i = uniqueSorted.length - 2; i >= 0; i -= 1) {
    const expectedPrev = addDaysToDateIso(uniqueSorted[i + 1]!, -1);
    if (uniqueSorted[i] === expectedPrev) {
      atual += 1;
    } else {
      break;
    }
  }

  return { atual, recorde };
}
