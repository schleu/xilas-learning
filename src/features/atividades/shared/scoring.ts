import type {
  AtividadeNivel,
  AtividadeTipo,
  PontuacaoModo,
} from "@/types/database";

export const BASE_POINTS = 100;
export const MIN_TIMED_FACTOR = 0.3;

export const LEVEL_MULTIPLIERS: Record<AtividadeNivel, number> = {
  iniciante: 1.0,
  intermediario: 1.5,
  avancado: 2.0,
  especialista: 3.0,
};

export const LEVEL_LABELS: Record<AtividadeNivel, string> = {
  iniciante: "Iniciante",
  intermediario: "Intermediário",
  avancado: "Avançado",
  especialista: "Especialista",
};

export const DEFAULT_REFERENCE_SECONDS: Record<AtividadeTipo, number> = {
  flashcard: 30,
  flipcard: 30,
  quiz: 30,
  quiz_escrito: 90,
  simulado: 30,
};

export interface CalculateItemPointsParams {
  nivel: AtividadeNivel;
  modo: PontuacaoModo;
  acertou: boolean;
  atividadeTipo?: AtividadeTipo;
  /** Tempo gasto na questão em milissegundos (relevante para modo `com_tempo`) */
  tempoGastoMs?: number;
  /** Tempo de referência opcional em segundos (sobrescreve o padrão do tipo de atividade) */
  referenceSeconds?: number;
  /** Nota percentual (0-100) usada no Quiz Escrito para pontuação parcial (40 <= score < 70) */
  writtenScorePercentual?: number;
}

export function getMaxPointsForLevel(nivel: AtividadeNivel): number {
  return Math.round(BASE_POINTS * LEVEL_MULTIPLIERS[nivel]);
}

/**
 * Calcula a pontuação de um item seguindo a Spec 03 (seção 4.2):
 * - Quanto maior o nível, maior a pontuação base.
 * - Modo `sem_tempo`: valor fixo por acerto.
 * - Modo `com_tempo`: decaimento linear até o piso de 30% do valor máximo do nível.
 * - Simulado sempre opera em modo `sem_tempo`.
 * - Quiz Escrito com acerto parcial (40 <= score < 70) concede 50% proporcional.
 */
export function calculateItemPoints(params: CalculateItemPointsParams): number {
  const {
    nivel,
    atividadeTipo = "quiz",
    acertou,
    tempoGastoMs = 0,
    referenceSeconds,
    writtenScorePercentual,
  } = params;

  // Regra de negócio (Spec 03): Simulado usa pontuação sem tempo
  const effectiveMode: PontuacaoModo =
    atividadeTipo === "simulado" ? "sem_tempo" : params.modo;

  const maxPoints = getMaxPointsForLevel(nivel);

  if (!acertou) {
    // Regra de pontuação parcial para Quiz Escrito (40% <= score < 70%)
    if (
      atividadeTipo === "quiz_escrito" &&
      typeof writtenScorePercentual === "number" &&
      writtenScorePercentual >= 40 &&
      writtenScorePercentual < 70
    ) {
      return Math.round(maxPoints * (writtenScorePercentual / 100) * 0.5);
    }
    return 0;
  }

  if (effectiveMode === "sem_tempo") {
    return maxPoints;
  }

  const refSeconds =
    referenceSeconds ?? DEFAULT_REFERENCE_SECONDS[atividadeTipo];
  const elapsedSeconds = Math.max(0, tempoGastoMs / 1000);
  const ratio = refSeconds > 0 ? Math.min(1, elapsedSeconds / refSeconds) : 1;
  const timeFactor = Math.max(MIN_TIMED_FACTOR, 1 - 0.7 * ratio);

  return Math.round(maxPoints * timeFactor);
}

export function calculateAccuracyRate(
  acertos: number,
  totalItens: number,
): number {
  if (totalItens <= 0) return 0;
  return Math.round((acertos / totalItens) * 1000) / 10;
}
