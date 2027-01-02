import { describe, expect, it } from "vitest";
import {
  calculateAccuracyRate,
  calculateItemPoints,
  getMaxPointsForLevel,
} from "@/features/atividades/shared/scoring";

describe("Motor de Pontuação (SDD Spec 03)", () => {
  it("concede mais pontos quanto maior o nível no modo sem_tempo", () => {
    const p1 = calculateItemPoints({
      nivel: "iniciante",
      modo: "sem_tempo",
      acertou: true,
    });
    const p2 = calculateItemPoints({
      nivel: "intermediario",
      modo: "sem_tempo",
      acertou: true,
    });
    const p3 = calculateItemPoints({
      nivel: "avancado",
      modo: "sem_tempo",
      acertou: true,
    });
    const p4 = calculateItemPoints({
      nivel: "especialista",
      modo: "sem_tempo",
      acertou: true,
    });

    expect(p1).toBe(100);
    expect(p2).toBe(150);
    expect(p3).toBe(200);
    expect(p4).toBe(300);
    expect(p1).toBeLessThan(p2);
    expect(p2).toBeLessThan(p3);
    expect(p3).toBeLessThan(p4);
  });

  it("retorna 0 pontos quando o usuário erra", () => {
    expect(
      calculateItemPoints({
        nivel: "especialista",
        modo: "com_tempo",
        acertou: false,
        tempoGastoMs: 1000,
      }),
    ).toBe(0);
  });

  it("reduz pontuação proporcionalmente ao tempo no modo com_tempo", () => {
    const instant = calculateItemPoints({
      nivel: "avancado",
      modo: "com_tempo",
      acertou: true,
      tempoGastoMs: 0,
    });
    const halfTime = calculateItemPoints({
      nivel: "avancado",
      modo: "com_tempo",
      acertou: true,
      tempoGastoMs: 15_000, // 50% de 30s -> fator 0.65 -> 130 pts
    });
    const fullTime = calculateItemPoints({
      nivel: "avancado",
      modo: "com_tempo",
      acertou: true,
      tempoGastoMs: 30_000, // 100% de 30s -> piso 30% -> 60 pts
    });
    const overTime = calculateItemPoints({
      nivel: "avancado",
      modo: "com_tempo",
      acertou: true,
      tempoGastoMs: 120_000, // mantém piso mínimo de 30% -> 60 pts
    });

    expect(instant).toBe(200);
    expect(halfTime).toBe(130);
    expect(fullTime).toBe(60);
    expect(overTime).toBe(60);
    expect(instant).toBeGreaterThan(halfTime);
    expect(halfTime).toBeGreaterThan(fullTime);
  });

  it("força pontuação sem_tempo (valor fixo) quando atividade é simulado", () => {
    const pts = calculateItemPoints({
      atividadeTipo: "simulado",
      nivel: "intermediario",
      modo: "com_tempo", // mesmo se passado com_tempo, simulado usa sem_tempo
      acertou: true,
      tempoGastoMs: 60_000,
    });

    expect(pts).toBe(getMaxPointsForLevel("intermediario"));
    expect(pts).toBe(150);
  });

  it("concede pontuação parcial para Quiz Escrito entre 40% e 69%", () => {
    const parcial = calculateItemPoints({
      atividadeTipo: "quiz_escrito",
      nivel: "avancado", // max 200
      modo: "sem_tempo",
      acertou: false,
      writtenScorePercentual: 60,
    });
    const abaixo = calculateItemPoints({
      atividadeTipo: "quiz_escrito",
      nivel: "avancado",
      modo: "sem_tempo",
      acertou: false,
      writtenScorePercentual: 35,
    });

    expect(parcial).toBe(60); // 200 * 0.60 * 0.5
    expect(abaixo).toBe(0);
  });

  it("calcula taxa de acerto com 1 casa decimal", () => {
    expect(calculateAccuracyRate(8, 10)).toBe(80);
    expect(calculateAccuracyRate(2, 3)).toBe(66.7);
    expect(calculateAccuracyRate(0, 0)).toBe(0);
  });

  it("soma multiplicadores por nível do item em sessão de nível misto", () => {
    const niveis = ["iniciante", "intermediario", "avancado", "especialista"] as const;
    const total = niveis.reduce(
      (sum, nivel) =>
        sum +
        calculateItemPoints({
          nivel,
          modo: "sem_tempo",
          acertou: true,
        }),
      0,
    );
    expect(total).toBe(100 + 150 + 200 + 300);
  });
});
