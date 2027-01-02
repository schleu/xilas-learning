import { addDaysToDateIso, toDateIso } from "@/features/progresso/assuntoProgress";

export const LEITNER_INTERVALS_DAYS: Record<number, number> = {
  1: 1,
  2: 3,
  3: 7,
  4: 14,
  5: 30,
};

export interface LeitnerState {
  caixa: number;
  acertos_seguidos: number;
  total_erros: number;
  proxima_em: string;
}

export function getLeitnerIntervalDays(caixa: number): number {
  const clamped = Math.max(1, Math.min(5, Math.round(caixa)));
  return LEITNER_INTERVALS_DAYS[clamped] ?? 30;
}

export function advanceLeitnerBox(
  current: Pick<LeitnerState, "caixa" | "acertos_seguidos" | "total_erros"> | null,
  acertou: boolean,
  today: Date | string = new Date(),
): LeitnerState {
  const todayIso = typeof today === "string" ? today : toDateIso(today);

  let nextCaixa: number;
  let nextStreak: number;
  let nextErros: number;

  if (!current) {
    if (acertou) {
      nextCaixa = 2;
      nextStreak = 1;
      nextErros = 0;
    } else {
      nextCaixa = 1;
      nextStreak = 0;
      nextErros = 1;
    }
  } else if (acertou) {
    nextCaixa = Math.min(5, current.caixa + 1);
    nextStreak = current.acertos_seguidos + 1;
    nextErros = current.total_erros;
  } else {
    nextCaixa = 1;
    nextStreak = 0;
    nextErros = current.total_erros + 1;
  }

  return {
    caixa: nextCaixa,
    acertos_seguidos: nextStreak,
    total_erros: nextErros,
    proxima_em: addDaysToDateIso(todayIso, getLeitnerIntervalDays(nextCaixa)),
  };
}
