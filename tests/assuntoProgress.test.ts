import { describe, expect, it } from "vitest";
import {
  EMPTY_ASSUNTO_PROGRESS,
  nextReviewDate,
  transitionAssuntoProgress,
} from "@/features/progresso/assuntoProgress";

describe("assuntoProgress", () => {
  it("segue intervalos de revisão 1, 7, 30 e 90 dias", () => {
    const base = new Date("2027-01-10T12:00:00.000Z");
    expect(nextReviewDate(0, base)).toBe("2027-01-11");
    expect(nextReviewDate(1, base)).toBe("2027-01-17");
    expect(nextReviewDate(2, base)).toBe("2027-02-09");
    expect(nextReviewDate(3, base)).toBe("2027-04-10");
    expect(nextReviewDate(10, base)).toBe("2027-04-10");
  });

  it("transita pendente -> estudando após 60s e não regride se já estudado", () => {
    const estudando = transitionAssuntoProgress(EMPTY_ASSUNTO_PROGRESS, {
      type: "open_60s",
    });
    expect(estudando.status).toBe("estudando");

    const estudado = transitionAssuntoProgress(estudando, {
      type: "mark_studied",
      now: new Date("2027-01-10T12:00:00.000Z"),
    });
    expect(estudado.status).toBe("estudado");
    expect(estudado.proxima_revisao_em).toBe("2027-01-11");

    const afterOpen = transitionAssuntoProgress(estudado, { type: "open_60s" });
    expect(afterOpen.status).toBe("estudado");
  });

  it("incrementa revisões e permite desmarcar", () => {
    const base = new Date("2027-01-10T12:00:00.000Z");
    const r1 = transitionAssuntoProgress(EMPTY_ASSUNTO_PROGRESS, {
      type: "register_review",
      now: base,
    });
    expect(r1.status).toBe("revisado");
    expect(r1.revisoes_count).toBe(1);
    expect(r1.proxima_revisao_em).toBe("2027-01-17");

    const cleared = transitionAssuntoProgress(r1, { type: "unmark" });
    expect(cleared).toEqual(EMPTY_ASSUNTO_PROGRESS);
  });
});
