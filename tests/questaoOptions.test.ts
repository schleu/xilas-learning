import { describe, expect, it } from "vitest";
import {
  formatQuestaoOpcao,
  getQuestaoOptions,
  isObjectiveQuestaoTipo,
} from "@/features/atividades/shared/questaoOptions";

describe("questaoOptions", () => {
  it("identifies objective question types", () => {
    expect(isObjectiveQuestaoTipo("multipla_escolha")).toBe(true);
    expect(isObjectiveQuestaoTipo("certo_errado")).toBe(true);
    expect(isObjectiveQuestaoTipo("escrita")).toBe(false);
  });

  it("returns 5 options (a-e) for 5-alternative multiple choice", () => {
    const opts = getQuestaoOptions({
      tipo: "multipla_escolha",
      alternativas: {
        a: "Opt A",
        b: "Opt B",
        c: "Opt C",
        d: "Opt D",
        e: "Opt E",
      },
    });
    expect(opts.map((o) => o.key)).toEqual(["a", "b", "c", "d", "e"]);
    expect(opts.map((o) => o.label)).toEqual(["A", "B", "C", "D", "E"]);
  });

  it("returns 4 options (a-d) when e is omitted, null, or blank", () => {
    expect(
      getQuestaoOptions({
        tipo: "multipla_escolha",
        alternativas: { a: "A", b: "B", c: "C", d: "D" },
      }).map((o) => o.key),
    ).toEqual(["a", "b", "c", "d"]);

    expect(
      getQuestaoOptions({
        tipo: "multipla_escolha",
        alternativas: { a: "A", b: "B", c: "C", d: "D", e: "   " },
      }).map((o) => o.key),
    ).toEqual(["a", "b", "c", "d"]);

    expect(
      getQuestaoOptions({
        tipo: "multipla_escolha",
        alternativas: { a: "A", b: "B", c: "C", d: "D", e: null },
      }).map((o) => o.key),
    ).toEqual(["a", "b", "c", "d"]);
  });

  it("returns Certo/Errado options with default and custom labels", () => {
    expect(
      getQuestaoOptions({
        tipo: "certo_errado",
        alternativas: null,
      }),
    ).toEqual([
      { key: "c", label: "C", text: "Certo" },
      { key: "e", label: "E", text: "Errado" },
    ]);

    expect(
      getQuestaoOptions({
        tipo: "certo_errado",
        alternativas: { c: "Afirmativa correta", e: "Afirmativa incorreta" },
      }),
    ).toEqual([
      { key: "c", label: "C", text: "Afirmativa correta" },
      { key: "e", label: "E", text: "Afirmativa incorreta" },
    ]);
  });

  it("formats selected option labels for feedback and review", () => {
    expect(formatQuestaoOpcao({ tipo: "certo_errado" }, "c")).toBe("Certo");
    expect(formatQuestaoOpcao({ tipo: "certo_errado" }, "e")).toBe("Errado");
    expect(formatQuestaoOpcao({ tipo: "multipla_escolha" }, "d")).toBe("D");
    expect(formatQuestaoOpcao({ tipo: "multipla_escolha" }, null)).toBe("");
  });
});
