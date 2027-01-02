import { describe, expect, it } from "vitest";
import { gerarPlano, roundRobinAssuntos } from "@/features/plano/gerarPlano";

describe("gerarPlano", () => {
  it("alterna matérias em round-robin", () => {
    const ordered = roundRobinAssuntos([
      { id: "a1", materia_id: "m1", ordem: 1 },
      { id: "a2", materia_id: "m1", ordem: 2 },
      { id: "b1", materia_id: "m2", ordem: 1 },
      { id: "b2", materia_id: "m2", ordem: 2 },
    ]);
    expect(ordered.map((x) => x.id)).toEqual(["a1", "b1", "a2", "b2"]);
  });

  it("não agenda itens após data_prova e cria revisões e simulados na reserva", () => {
    const result = gerarPlano({
      assuntosPendentes: [
        { id: "a1", materia_id: "m1", ordem: 1, errorCount: 3 },
        { id: "b1", materia_id: "m2", ordem: 1, errorCount: 1 },
      ],
      dataProva: "2027-01-20",
      inicio: "2027-01-01",
      diasSemana: [1, 2, 3, 4, 5],
      assuntosPorDia: 1,
      reservaRevisaoDias: 7,
    });

    expect(result.alerta).toBeNull();
    expect(result.items.every((i) => i.data <= "2027-01-20")).toBe(true);
    expect(result.items.some((i) => i.tipo === "estudo")).toBe(true);
    expect(result.items.some((i) => i.tipo === "revisao")).toBe(true);
    expect(result.items.some((i) => i.tipo === "simulado")).toBe(true);
  });

  it("emite alerta capacidade_insuficiente quando não há dias suficientes", () => {
    const result = gerarPlano({
      assuntosPendentes: [
        { id: "a1", materia_id: "m1", ordem: 1 },
        { id: "a2", materia_id: "m1", ordem: 2 },
        { id: "a3", materia_id: "m1", ordem: 3 },
        { id: "a4", materia_id: "m1", ordem: 4 },
        { id: "a5", materia_id: "m1", ordem: 5 },
      ],
      dataProva: "2027-01-06",
      inicio: "2027-01-01",
      diasSemana: [1, 2, 3, 4, 5],
      assuntosPorDia: 1,
      reservaRevisaoDias: 2,
    });

    expect(result.alerta).toBe("capacidade_insuficiente");
    expect(result.assuntosPorDiaNecessario).toBeGreaterThan(1);
  });
});
