import { describe, expect, it } from "vitest";
import { calculateStreak } from "@/features/progresso/streak";

describe("calculateStreak", () => {
  it("retorna 0 para lista vazia", () => {
    expect(calculateStreak([], "2027-01-10")).toEqual({ atual: 0, recorde: 0 });
  });

  it("calcula sequência atual quando ativo ontem ou hoje", () => {
    expect(
      calculateStreak(
        ["2027-01-08", "2027-01-09", "2027-01-10", "2027-01-10"],
        "2027-01-10",
      ),
    ).toEqual({ atual: 3, recorde: 3 });

    expect(
      calculateStreak(["2027-01-08", "2027-01-09"], "2027-01-10"),
    ).toEqual({ atual: 2, recorde: 2 });
  });

  it("zera sequência atual se ontem e hoje não foram ativos, preservando recorde", () => {
    expect(
      calculateStreak(
        ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-08"],
        "2027-01-10",
      ),
    ).toEqual({ atual: 0, recorde: 4 });
  });
});
