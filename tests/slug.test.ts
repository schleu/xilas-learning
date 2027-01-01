import { describe, expect, it } from "vitest";
import {
  buildAssuntoSlugMap,
  buildConcursoSlugMap,
  buildMateriaSlugMap,
  buildSlugMap,
  CONCURSO_RESERVED_SLUGS,
  resolveItemBySlugOrId,
  slugify,
} from "@/lib/slug";

describe("slugify", () => {
  it("strips accents, lowercases, and normalizes separators", () => {
    expect(slugify("Banco do Nordeste — Analista Bancário!")).toBe(
      "banco-do-nordeste-analista-bancario",
    );
    expect(slugify("Língua Portuguesa & Redação")).toBe(
      "lingua-portuguesa-redacao",
    );
    expect(slugify("   1.1   Noções de Informática   ")).toBe(
      "1-1-nocoes-de-informatica",
    );
  });

  it("truncates long labels at a word boundary", () => {
    const longTitle =
      "Sistema Financeiro Nacional Conselho Monetario Nacional Banco Central e Bancos Federais";
    const slug = slugify(longTitle, 50);
    expect(slug.length).toBeLessThanOrEqual(50);
    expect(slug.endsWith("-")).toBe(false);
    expect(slug).toBe("sistema-financeiro-nacional-conselho-monetario");
  });

  it("falls back to 'item' when string has no alphanumeric characters", () => {
    expect(slugify("!!!")).toBe("item");
    expect(slugify("   ")).toBe("item");
  });
});

describe("buildSlugMap", () => {
  it("assigns deterministic suffixed slugs for duplicates", () => {
    const items = [
      { id: "c-2", titulo: "Banco do Brasil", created_at: "2026-02-01T00:00:00Z" },
      { id: "c-1", titulo: "Banco do Brasil", created_at: "2026-01-01T00:00:00Z" },
      { id: "c-3", titulo: "Banco do Brasil", created_at: "2026-03-01T00:00:00Z" },
    ];
    const map = buildConcursoSlugMap(items);
    expect(map.get("c-1")).toBe("banco-do-brasil");
    expect(map.get("c-2")).toBe("banco-do-brasil-2");
    expect(map.get("c-3")).toBe("banco-do-brasil-3");
  });

  it("avoids reserved slugs like 'novo' using fallbackPrefix", () => {
    const items = [
      { id: "1", titulo: "Novo", created_at: "2026-01-01T00:00:00Z" },
      { id: "2", titulo: "Novo Concurso", created_at: "2026-01-02T00:00:00Z" },
    ];
    const map = buildSlugMap(items, (c) => c.titulo, {
      reserved: CONCURSO_RESERVED_SLUGS,
      fallbackPrefix: "concurso",
    });
    expect(map.get("1")).toBe("novo-concurso");
    expect(map.get("2")).toBe("novo-concurso-2");
  });

  it("sorts assuntos by ordem deterministically", () => {
    const assuntos = [
      { id: "b", titulo: "Introdução", ordem: 2, created_at: "2026-01-01T00:00:00Z" },
      { id: "a", titulo: "Introdução", ordem: 1, created_at: "2026-02-01T00:00:00Z" },
    ];
    const map = buildAssuntoSlugMap(assuntos);
    expect(map.get("a")).toBe("introducao");
    expect(map.get("b")).toBe("introducao-2");
  });

  it("builds slugs for matérias", () => {
    const materias = [
      { id: "m1", nome: "Conhecimentos Bancários", created_at: "2026-01-01T00:00:00Z" },
    ];
    expect(buildMateriaSlugMap(materias).get("m1")).toBe(
      "conhecimentos-bancarios",
    );
  });
});

describe("resolveItemBySlugOrId", () => {
  const concursos = [
    {
      id: "550e8400-e29b-41d4-a716-446655440000",
      titulo: "DATAPREV — Analista de TI",
      created_at: "2026-01-01T00:00:00Z",
    },
    {
      id: "660e8400-e29b-41d4-a716-446655440000",
      titulo: "BNB — Analista Bancário",
      created_at: "2026-01-02T00:00:00Z",
    },
  ];

  it("resolves by friendly slug (case-insensitive)", () => {
    const res = resolveItemBySlugOrId(
      concursos,
      "BNB-Analista-Bancario",
      (c) => c.titulo,
      { reserved: CONCURSO_RESERVED_SLUGS, fallbackPrefix: "concurso" },
    );
    expect(res.item?.id).toBe("660e8400-e29b-41d4-a716-446655440000");
    expect(res.slug).toBe("bnb-analista-bancario");
    expect(res.matchedById).toBe(false);
  });

  it("resolves legacy UUID and marks matchedById=true for canonical redirect", () => {
    const res = resolveItemBySlugOrId(
      concursos,
      "550e8400-e29b-41d4-a716-446655440000",
      (c) => c.titulo,
      { reserved: CONCURSO_RESERVED_SLUGS, fallbackPrefix: "concurso" },
    );
    expect(res.item?.titulo).toBe("DATAPREV — Analista de TI");
    expect(res.slug).toBe("dataprev-analista-de-ti");
    expect(res.matchedById).toBe(true);
  });

  it("resolves legacy codigo (case-insensitive) and marks matchedById=true for canonical redirect", () => {
    const assuntos = [
      {
        id: "f91bde5f-2219-4829-bb44-5a2191b59710",
        codigo: "cb-01",
        titulo: "Sistema Financeiro Nacional (SFN, CMN, BACEN e bancos federais)",
        ordem: 0,
        created_at: "2026-01-01T00:00:00Z",
      },
    ];
    const res = resolveItemBySlugOrId(assuntos, "CB-01", (a) => a.titulo, {
      fallbackPrefix: "assunto",
    });
    expect(res.item?.id).toBe("f91bde5f-2219-4829-bb44-5a2191b59710");
    expect(res.slug).toBe(
      "sistema-financeiro-nacional-sfn-cmn-bacen-e-bancos-federais",
    );
    expect(res.matchedById).toBe(true);
  });

  it("returns null for unknown or empty params", () => {
    expect(
      resolveItemBySlugOrId(concursos, "nao-existe", (c) => c.titulo),
    ).toEqual({ item: null, slug: null, matchedById: false });
    expect(
      resolveItemBySlugOrId(concursos, undefined, (c) => c.titulo),
    ).toEqual({ item: null, slug: null, matchedById: false });
  });
});
