import { describe, expect, it } from "vitest";
import {
  advanceLeitnerBox,
  getLeitnerIntervalDays,
} from "@/features/progresso/leitner";

describe("leitner", () => {
  it("mapeia corretamente os intervalos das 5 caixas", () => {
    expect(getLeitnerIntervalDays(1)).toBe(1);
    expect(getLeitnerIntervalDays(2)).toBe(3);
    expect(getLeitnerIntervalDays(3)).toBe(7);
    expect(getLeitnerIntervalDays(4)).toBe(14);
    expect(getLeitnerIntervalDays(5)).toBe(30);
  });

  it("leva o item à caixa 5 após acertos seguidos e trava em 30 dias", () => {
    let state = advanceLeitnerBox(null, true, "2027-01-01");
    expect(state.caixa).toBe(2);
    expect(state.proxima_em).toBe("2027-01-04");

    state = advanceLeitnerBox(state, true, "2027-01-04");
    expect(state.caixa).toBe(3);
    expect(state.proxima_em).toBe("2027-01-11");

    state = advanceLeitnerBox(state, true, "2027-01-11");
    expect(state.caixa).toBe(4);
    expect(state.proxima_em).toBe("2027-01-25");

    state = advanceLeitnerBox(state, true, "2027-01-25");
    expect(state.caixa).toBe(5);
    expect(state.proxima_em).toBe("2027-02-24");

    state = advanceLeitnerBox(state, true, "2027-02-24");
    expect(state.caixa).toBe(5);
    expect(state.acertos_seguidos).toBe(5);
  });

  it("retorna para caixa 1 (amanhã) ao errar", () => {
    const failed = advanceLeitnerBox(
      { caixa: 4, acertos_seguidos: 3, total_erros: 1 },
      false,
      "2027-01-10",
    );
    expect(failed.caixa).toBe(1);
    expect(failed.acertos_seguidos).toBe(0);
    expect(failed.total_erros).toBe(2);
    expect(failed.proxima_em).toBe("2027-01-11");
  });
});
