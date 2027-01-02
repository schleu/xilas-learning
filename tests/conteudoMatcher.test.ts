import { describe, expect, it } from "vitest";
import {
  matchTopicToAssuntos,
  parseConteudoDescricao,
  resolveConcursoStudyCatalog,
  type AssuntoMatchSource,
} from "@/features/concursos/conteudoMatcher";
import type { ConteudoProgramatico, Materia } from "@/types/database";

const makeMateria = (
  id: string,
  nome: string,
  concurso_id: string | null = null,
): Materia => ({
  id,
  concurso_id,
  nome,
  descricao: null,
  cor: "#3b82f6",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
});

const makeAssunto = (
  id: string,
  materia_id: string,
  titulo: string,
  ordem = 0,
  descricao = "",
  codigo: string | null = null,
): AssuntoMatchSource => ({
  id,
  materia_id,
  codigo,
  titulo,
  descricao,
  ordem,
  created_at: "2026-01-01T00:00:00Z",
});

const makeConteudo = (
  id: string,
  titulo: string,
  opts: {
    materia_id?: string | null;
    descricao?: string | null;
    tipo?: "geral" | "especifico";
    concurso_id?: string;
  } = {},
): ConteudoProgramatico => ({
  id,
  concurso_id: opts.concurso_id ?? "c-bnb",
  tipo: opts.tipo ?? "geral",
  titulo,
  descricao: opts.descricao ?? null,
  materia_id: opts.materia_id ?? null,
  ordem: 0,
  created_at: "2026-01-01T00:00:00Z",
});

describe("parseConteudoDescricao", () => {
  it("returns empty mode for null, undefined or blank strings", () => {
    expect(parseConteudoDescricao(null)).toEqual({ mode: "empty", items: [] });
    expect(parseConteudoDescricao(undefined)).toEqual({
      mode: "empty",
      items: [],
    });
    expect(parseConteudoDescricao("   ")).toEqual({ mode: "empty", items: [] });
  });

  it("keeps short single-segment metadata as meta mode", () => {
    const parsed = parseConteudoDescricao(
      "12 questões, peso 1, pontuação máxima 12",
    );
    expect(parsed.mode).toBe("meta");
    expect(parsed.summaryText).toBe(
      "12 questões, peso 1, pontuação máxima 12",
    );
    expect(parsed.items).toEqual([]);
  });

  it("parses semicolon-separated BNB Português preserving parenthesized subitems", () => {
    const raw =
      "1. Compreensão e interpretação de textos de gêneros variados; 2. Tipos e gêneros textuais; 3. Ortografia oficial; 4. Coesão textual (4.1 referenciação, substituição, repetição e conectores; 4.2 tempos e modos verbais); 5. Estrutura morfossintática (5.1 classes de palavras; 5.2 coordenação; 5.3 subordinação; 5.4 pontuação; 5.5 concordância verbal e nominal; 5.6 regência verbal e nominal; 5.7 crase; 5.8 pronomes átonos); 6. Reescrita de frases e parágrafos (6.1 significação; 6.2 substituição; 6.3 reorganização; 6.4 gêneros e níveis de formalidade).";

    const parsed = parseConteudoDescricao(raw);
    expect(parsed.mode).toBe("list");
    expect(parsed.items).toHaveLength(6);

    expect(parsed.items[0]).toMatchObject({
      code: "1",
      text: "Compreensão e interpretação de textos de gêneros variados",
      subitems: [],
    });
    expect(parsed.items[3]).toMatchObject({
      code: "4",
      text: "Coesão textual",
      subitems: [
        "4.1 referenciação, substituição, repetição e conectores",
        "4.2 tempos e modos verbais",
      ],
    });
    expect(parsed.items[4]?.subitems).toHaveLength(8);
    expect(parsed.items[5]?.subitems).toHaveLength(4);
  });

  it("parses range codes and newline-separated lists", () => {
    const raw =
      "1. Sistema Financeiro Nacional (1.1–1.3); 3.9–3.12 Convênios, Compensação, Cobrança e SPB; 7. Política de Responsabilidade Socioambiental do BNB";
    const parsed = parseConteudoDescricao(raw);
    expect(parsed.mode).toBe("list");
    expect(parsed.items.map((i) => i.code)).toEqual(["1", "3.9–3.12", "7"]);
    expect(parsed.items[0]?.subitems).toEqual([]);
    expect(parsed.items[1]?.text).toBe(
      "Convênios, Compensação, Cobrança e SPB",
    );

    const byNewline = parseConteudoDescricao("- Tópico A\n- Tópico B\n- Tópico C");
    expect(byNewline.mode).toBe("list");
    expect(byNewline.items.map((i) => i.text)).toEqual([
      "Tópico A",
      "Tópico B",
      "Tópico C",
    ]);
  });
});

describe("resolveConcursoStudyCatalog", () => {
  const matPort = makeMateria("m-port", "Língua Portuguesa", "c-dataprev");
  const matSec = makeMateria("m-sec", "SEGURANÇA DA INFORMAÇÃO", null);
  const matMat = makeMateria("m-mat", "Matemática e RLM (BNB)", "c-bnb");
  const matEmpty = makeMateria("m-empty", "Língua Inglesa", null);
  const matBI = makeMateria(
    "m-bi",
    "INTELIGÊNCIA DE NEGÓCIOS (BUSINESS INTELLIGENCE)",
    null,
  );

  const assuntos: AssuntoMatchSource[] = [
    makeAssunto("a-p1", "m-port", "Compreensão e interpretação de textos", 0),
    makeAssunto("a-s1", "m-sec", "Políticas de segurança da informação", 0),
    makeAssunto("a-s2", "m-sec", "Controle de acesso. Protocolo OAuth2", 1),
    makeAssunto("a-m1", "m-mat", "Números reais, múltiplos e divisores", 0),
    makeAssunto(
      "a-bi1",
      "m-bi",
      "Arquitetura e aplicações de data warehouse com ETL e OLAP",
      0,
    ),
  ];

  it("matches direct materia_id, strong catalog materia, strong catalog assunto, and avoids false positives", () => {
    const conteudos = [
      makeConteudo("cp-port", "Língua Portuguesa", {
        concurso_id: "c-dataprev",
        materia_id: "m-port",
      }),
      makeConteudo("cp-ing", "Língua Inglesa", { concurso_id: "c-dataprev" }),
      makeConteudo("cp-rlm", "Raciocínio Lógico Matemático", {
        concurso_id: "c-dataprev",
      }),
      makeConteudo(
        "cp-sec",
        "Legislação Acerca de Segurança da Informação e Proteção de Dados",
        { concurso_id: "c-dataprev" },
      ),
      makeConteudo("cp-esp", "Conhecimentos Específicos", {
        concurso_id: "c-dataprev",
        tipo: "especifico",
      }),
      makeConteudo(
        "cp-dw",
        "Arquitetura e aplicações de data warehouse",
        { concurso_id: "c-dataprev", tipo: "especifico" },
      ),
    ];

    const res = resolveConcursoStudyCatalog({
      concursoId: "c-dataprev",
      conteudos,
      allMaterias: [matPort, matSec, matMat, matEmpty, matBI],
      allAssuntos: assuntos,
    });

    expect(res.matchByConteudoId.get("cp-port")?.source).toBe("direct");
    expect(res.matchByConteudoId.get("cp-port")?.materia?.id).toBe("m-port");

    expect(res.matchByConteudoId.get("cp-sec")?.source).toBe("catalog_materia");
    expect(res.matchByConteudoId.get("cp-sec")?.materia?.id).toBe("m-sec");
    expect(res.matchByConteudoId.get("cp-sec")?.assuntos).toHaveLength(2);

    expect(res.matchByConteudoId.get("cp-dw")?.source).toBe("catalog_assunto");
    expect(res.matchByConteudoId.get("cp-dw")?.materia?.id).toBe("m-bi");
    expect(res.matchByConteudoId.get("cp-dw")?.assuntos.map((a) => a.id)).toEqual([
      "a-bi1",
    ]);

    expect(res.matchByConteudoId.get("cp-ing")?.source).toBe("none");
    expect(res.matchByConteudoId.get("cp-rlm")?.source).toBe("none");
    expect(res.matchByConteudoId.get("cp-esp")?.source).toBe("none");

    expect(res.catalogMatchedMateriaIds.has("m-sec")).toBe(true);
    expect(res.catalogMatchedMateriaIds.has("m-bi")).toBe(true);
    expect(res.catalogMatchedMateriaIds.has("m-port")).toBe(false);
    expect(res.unlinkedConteudos.map((c) => c.id)).toEqual([
      "cp-ing",
      "cp-rlm",
      "cp-esp",
    ]);
  });
});

describe("matchTopicToAssuntos", () => {
  const cbAssuntos: AssuntoMatchSource[] = [
    makeAssunto(
      "cb-01",
      "m-cb",
      "Sistema Financeiro Nacional (SFN, CMN, BACEN e bancos federais)",
      0,
      "**Itens 1, 1.1, 1.2 e 1.3** *(Sessão 1)*",
      "cb-01",
    ),
    makeAssunto(
      "cb-02",
      "m-cb",
      "Cadastro de pessoas físicas e jurídicas (itens 2.1–2.2.4)",
      1,
      "",
      "cb-02",
    ),
    makeAssunto(
      "cb-03",
      "m-cb",
      "Fundamentos do crédito e riscos da atividade bancária (itens 2.3–2.5.2)",
      2,
      "",
      "cb-03",
    ),
    makeAssunto(
      "cb-04",
      "m-cb",
      "Tipos de operações de crédito bancário e Crédito Geral (itens 2.6–2.7.6)",
      3,
      "",
      "cb-04",
    ),
    makeAssunto(
      "cb-05",
      "m-cb",
      "Convênios, compensação, cobrança e SPB (itens 3.9–3.12)",
      4,
      "",
      "cb-05",
    ),
    makeAssunto(
      "cb-11",
      "m-cb",
      "Política de Responsabilidade Socioambiental e Estratégia ASG do BNB (itens 7–8)",
      10,
      "",
      "cb-11",
    ),
  ];

  const ptAssuntos: AssuntoMatchSource[] = [
    makeAssunto("pt-1", "m-pt", "Domínio da ortografia oficial", 2),
    makeAssunto("pt-2", "m-pt", "Emprego do sinal indicativo de crase", 13),
    makeAssunto("pt-3", "m-pt", "Concordância verbal e nominal", 11),
  ];

  it("matches by cited item numbers and ranges", () => {
    const t1 = { code: "1", text: "SFN", subitems: [], raw: "1. SFN" };
    expect(matchTopicToAssuntos(t1, cbAssuntos).map((a) => a.id)).toEqual([
      "cb-01",
    ]);

    const t2 = {
      code: "2",
      text: "Operações de Crédito Bancário",
      subitems: [],
      raw: "2. Operações de Crédito Bancário",
    };
    expect(matchTopicToAssuntos(t2, cbAssuntos).map((a) => a.id)).toEqual([
      "cb-02",
      "cb-03",
      "cb-04",
    ]);

    const t3 = {
      code: "3.9–3.12",
      text: "Convênios, Compensação, Cobrança e SPB",
      subitems: [],
      raw: "3.9–3.12 Convênios, Compensação, Cobrança e SPB",
    };
    expect(matchTopicToAssuntos(t3, cbAssuntos).map((a) => a.id)).toEqual([
      "cb-05",
    ]);

    const t7 = {
      code: "7",
      text: "Política de Responsabilidade Socioambiental do BNB",
      subitems: [],
      raw: "7. Política",
    };
    const t8 = {
      code: "8",
      text: "Estratégia ASG do BNB",
      subitems: [],
      raw: "8. ASG",
    };
    expect(matchTopicToAssuntos(t7, cbAssuntos).map((a) => a.id)).toEqual([
      "cb-11",
    ]);
    expect(matchTopicToAssuntos(t8, cbAssuntos).map((a) => a.id)).toEqual([
      "cb-11",
    ]);
  });

  it("matches by phrase and significant token overlap including subitems", () => {
    const ortografia = {
      code: "3",
      text: "Ortografia oficial",
      subitems: [],
      raw: "3. Ortografia oficial",
    };
    expect(matchTopicToAssuntos(ortografia, ptAssuntos).map((a) => a.id)).toEqual([
      "pt-1",
    ]);

    const morfossintaxe = {
      code: "5",
      text: "Estrutura morfossintática",
      subitems: ["5.5 concordância verbal e nominal", "5.7 crase"],
      raw: "5. Estrutura morfossintática",
    };
    expect(
      matchTopicToAssuntos(morfossintaxe, ptAssuntos).map((a) => a.id),
    ).toEqual(["pt-3", "pt-2"]);
  });

  it("returns empty array when nothing matches", () => {
    const unrelated = {
      code: "99",
      text: "Direito Aeronáutico Espacial",
      subitems: [],
      raw: "99. Direito Aeronáutico Espacial",
    };
    expect(matchTopicToAssuntos(unrelated, ptAssuntos)).toEqual([]);
  });
});
