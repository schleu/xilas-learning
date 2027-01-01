import { describe, expect, it } from "vitest";
import { parseMarkdownBlocks } from "@/components/ui/study-markdown";
import {
  buildAssuntosFromConteudoProgramatico,
  filterConcursoStudyContent,
  isSafeHttpUrl,
  normalizeStudyReferences,
  type StudyMateriaGroup,
} from "@/features/concursos/studyHelpers";
import type { Assunto, ConteudoProgramatico, Materia } from "@/types/database";

const makeMateria = (id: string, nome: string): Materia => ({
  id,
  user_id: "u1",
  concurso_id: "c1",
  nome,
  descricao: null,
  cor: "#3b82f6",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
});

const makeAssunto = (
  id: string,
  materiaId: string,
  titulo: string,
  descricao = "",
): Assunto => ({
  id,
  materia_id: materiaId,
  user_id: "u1",
  titulo,
  descricao,
  ordem: 0,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
});

const makeConteudo = (
  id: string,
  titulo: string,
  descricao: string | null = null,
): ConteudoProgramatico => ({
  id,
  concurso_id: "c1",
  user_id: "u1",
  tipo: "especifico",
  titulo,
  descricao,
  materia_id: null,
  concluido: false,
  ordem: 0,
  created_at: "2026-01-01T00:00:00Z",
});

describe("isSafeHttpUrl", () => {
  it("accepts http and https URLs and rejects unsafe schemes", () => {
    expect(isSafeHttpUrl("https://www.planalto.gov.br")).toBe(true);
    expect(isSafeHttpUrl("http://exemplo.com.br/edital")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,<h1>hi</h1>")).toBe(false);
    expect(isSafeHttpUrl("")).toBe(false);
    expect(isSafeHttpUrl("not-a-url")).toBe(false);
  });
});

describe("normalizeStudyReferences", () => {
  it("sanitizes valid/malformed entries, strips unsafe URLs, and coerces invalid types", () => {
    const refs = normalizeStudyReferences([
      {
        titulo: "  Lei Complementar 179/2021  ",
        tipo: "lei",
        autor_ou_orgao: " Presidência ",
        url: "https://www.planalto.gov.br",
        observacao: " Autonomia do BACEN ",
      },
      {
        titulo: "Link perigoso",
        tipo: "desconhecido",
        url: "javascript:alert('xss')",
      },
      { titulo: "   ", tipo: "livro" },
      null,
      "invalid",
    ]);

    expect(refs).toEqual([
      {
        titulo: "Lei Complementar 179/2021",
        tipo: "lei",
        autor_ou_orgao: "Presidência",
        url: "https://www.planalto.gov.br",
        observacao: "Autonomia do BACEN",
      },
      {
        titulo: "Link perigoso",
        tipo: "outro",
        autor_ou_orgao: "",
        url: "",
        observacao: "",
      },
    ]);
  });

  it("returns empty array for non-array input", () => {
    expect(normalizeStudyReferences(null)).toEqual([]);
    expect(normalizeStudyReferences(undefined)).toEqual([]);
    expect(normalizeStudyReferences({})).toEqual([]);
  });
});

describe("parseMarkdownBlocks", () => {
  it("parses headings, paragraphs, lists, blockquotes, tables, and rules", () => {
    const md = [
      "## Sistema Financeiro Nacional",
      "",
      "Parágrafo introdutório com **negrito**.",
      "",
      "- CMN",
      "- BACEN",
      "",
      "1. Primeiro passo",
      "2. Segundo passo",
      "",
      "> Pegadinha de prova",
      "",
      "| Órgão | Função |",
      "| :--- | :--- |",
      "| CMN | Normativo |",
      "| BACEN | Executor |",
      "",
      "---",
    ].join("\n");

    const blocks = parseMarkdownBlocks(md);
    expect(blocks).toEqual([
      { type: "heading", level: 2, text: "Sistema Financeiro Nacional" },
      { type: "paragraph", text: "Parágrafo introdutório com **negrito**." },
      { type: "ul", items: ["CMN", "BACEN"] },
      { type: "ol", items: ["Primeiro passo", "Segundo passo"] },
      { type: "blockquote", lines: ["Pegadinha de prova"] },
      {
        type: "table",
        headers: ["Órgão", "Função"],
        rows: [
          ["CMN", "Normativo"],
          ["BACEN", "Executor"],
        ],
      },
      { type: "hr" },
    ]);
  });
});

describe("filterConcursoStudyContent", () => {
  const m1 = makeMateria("m1", "Língua Portuguesa");
  const m2 = makeMateria("m2", "Conhecimentos Bancários");
  const groups: StudyMateriaGroup[] = [
    {
      materia: m1,
      assuntos: [
        makeAssunto("a1", "m1", "Compreensão de textos"),
        makeAssunto("a2", "m1", "Ortografia oficial"),
      ],
    },
    {
      materia: m2,
      assuntos: [
        makeAssunto("a3", "m2", "Sistema Financeiro Nacional"),
        makeAssunto("a4", "m2", "Mercado de Câmbio"),
      ],
    },
  ];
  const unlinked = [makeConteudo("cp1", "Atualidades do Mercado Financeiro")];

  it("matches matéria names accent-insensitively and preserves all its assuntos", () => {
    const res = filterConcursoStudyContent(groups, unlinked, "lingua");
    expect(res.groups).toHaveLength(1);
    expect(res.groups[0]!.materia.id).toBe("m1");
    expect(res.groups[0]!.assuntos).toHaveLength(2);
    expect(res.unlinkedConteudos).toHaveLength(0);
  });

  it("filters down to matching assuntos and unlinked conteudos", () => {
    const res = filterConcursoStudyContent(groups, unlinked, "cambio");
    expect(res.groups).toHaveLength(1);
    expect(res.groups[0]!.assuntos.map((a) => a.id)).toEqual(["a4"]);

    const res2 = filterConcursoStudyContent(groups, unlinked, "atualidades");
    expect(res2.groups).toHaveLength(0);
    expect(res2.unlinkedConteudos.map((c) => c.id)).toEqual(["cp1"]);
  });
});

describe("buildAssuntosFromConteudoProgramatico", () => {
  it("splits numbered edital descriptions into multiple assuntos", () => {
    const result = buildAssuntosFromConteudoProgramatico({
      titulo: "Língua Portuguesa",
      descricao:
        "1 Compreensão e interpretação de textos. 2 Ortografia oficial. 3 Emprego de crase.",
    });
    expect(result.length).toBe(3);
    expect(result[0]!.titulo).toContain("Compreensão e interpretação");
    expect(result[2]!.titulo).toContain("Emprego de crase");
  });

  it("falls back to single assunto when description is empty or plain", () => {
    expect(
      buildAssuntosFromConteudoProgramatico({
        titulo: "Ética no Serviço Público",
        descricao: null,
      }),
    ).toEqual([
      {
        titulo: "Ética no Serviço Público",
        descricao: "Ética no Serviço Público",
      },
    ]);
  });
});
