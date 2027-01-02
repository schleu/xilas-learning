import { describe, expect, it } from "vitest";
import { sortConcursosByUpcoming } from "@/features/concursos/concursoSort";
import type { Concurso } from "@/types/database";

function makeConcurso(overrides: Partial<Concurso> & { id: string; titulo: string }): Concurso {
  return {
    descricao: "",
    valor: null,
    data_prova: null,
    horario_prova: null,
    tempo_prova: null,
    data_inscricao_inicio: null,
    data_inscricao_fim: null,
    edital_url: null,
    edital_resumo: null,
    criterios_desempate: null,
    banca_examinadora: null,
    source_url: null,
    scraped_metadata: null,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

describe("sortConcursosByUpcoming", () => {
  const today = "2027-01-01";

  it("orders nearest upcoming exam first, then upcoming inscription, undated, and past exams last", () => {
    const list = [
      makeConcurso({
        id: "past",
        titulo: "Prova Passada",
        data_prova: "2026-11-15",
      }),
      makeConcurso({
        id: "undated-old",
        titulo: "Sem Data Antigo",
        created_at: "2026-11-01T00:00:00Z",
      }),
      makeConcurso({
        id: "future-far",
        titulo: "Prova Distante",
        data_prova: "2027-06-20",
      }),
      makeConcurso({
        id: "insc-soon",
        titulo: "Inscrição Aberta",
        data_inscricao_fim: "2027-01-15",
      }),
      makeConcurso({
        id: "future-near",
        titulo: "Prova Próxima",
        data_prova: "2027-02-10",
      }),
      makeConcurso({
        id: "undated-new",
        titulo: "Sem Data Novo",
        created_at: "2026-12-20T00:00:00Z",
      }),
      makeConcurso({
        id: "today",
        titulo: "Prova Hoje",
        data_prova: "2027-01-01",
      }),
    ];

    const sorted = sortConcursosByUpcoming(list, today);
    expect(sorted.map((c) => c.id)).toEqual([
      "today",
      "future-near",
      "future-far",
      "insc-soon",
      "undated-new",
      "undated-old",
      "past",
    ]);
  });

  it("orders multiple past exams with the most recent first", () => {
    const list = [
      makeConcurso({ id: "old", titulo: "A", data_prova: "2025-05-01" }),
      makeConcurso({ id: "recent", titulo: "B", data_prova: "2026-12-20" }),
    ];

    const sorted = sortConcursosByUpcoming(list, today);
    expect(sorted.map((c) => c.id)).toEqual(["recent", "old"]);
  });

  it("does not mutate the input array", () => {
    const original = [
      makeConcurso({ id: "b", titulo: "B", data_prova: "2027-05-01" }),
      makeConcurso({ id: "a", titulo: "A", data_prova: "2027-02-01" }),
    ];
    const sorted = sortConcursosByUpcoming(original, today);
    expect(original.map((c) => c.id)).toEqual(["b", "a"]);
    expect(sorted.map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("places arquivado concursos after past exams", () => {
    const list = [
      makeConcurso({
        id: "archived-future",
        titulo: "Arquivado",
        status: "arquivado",
        data_prova: "2027-08-01",
      }),
      makeConcurso({
        id: "past",
        titulo: "Prova Passada",
        status: "edital_publicado",
        data_prova: "2026-10-01",
      }),
      makeConcurso({
        id: "rumor",
        titulo: "Rumor TI",
        status: "rumor",
      }),
    ];

    const sorted = sortConcursosByUpcoming(list, today);
    expect(sorted.map((c) => c.id)).toEqual([
      "rumor",
      "past",
      "archived-future",
    ]);
  });
});
