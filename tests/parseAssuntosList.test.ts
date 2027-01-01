import { describe, expect, it } from "vitest";
import { parseAssuntosFromText } from "@/features/estudo/parseAssuntosList";

describe("parseAssuntosFromText", () => {
  it("extrai matéria e itens numerados desprezando os números (1, 4.1, 5.1, ...) e juntando quebras de linha", () => {
    const input = `LÍNGUA PORTUGUESA: 1 Compreensão e interpretação de textos de gêneros variados. 2 Reconhecimento de
tipos e gêneros textuais. 3 Domínio da ortografia oficial. 4 Domínio dos mecanismos de coesão textual. 4.1
Emprego de elementos de referenciação, substituição e repetição, de conectores e de outros elementos de
sequenciação textual. 4.2 Emprego de tempos e modos verbais. 5 Domínio da estrutura morfossintática do
período. 5.1 Emprego das classes de palavras. 5.2 Relações de coordenação entre orações e entre termos da
oração. 5.3 Relações de subordinação entre orações e entre termos da oração. 5.4 Emprego dos sinais de
pontuação. 5.5 Concordância verbal e nominal. 5.6 Regência verbal e nominal. 5.7 Emprego do sinal indicativo
de crase. 5.8 Colocação dos pronomes átonos. 6 Reescrita de frases e parágrafos do texto. 6.1 Significação das
palavras. 6.2 Substituição de palavras ou de trechos de texto. 6.3 Reorganização da estrutura de orações e de
períodos do texto. 6.4 Reescrita de textos de diferentes gêneros e níveis de formalidade.`;

    const groups = parseAssuntosFromText(input);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.materiaNome).toBe("LÍNGUA PORTUGUESA");
    expect(groups[0]!.assuntos).toHaveLength(20);

    expect(groups[0]!.assuntos[0]!.titulo).toBe(
      "Compreensão e interpretação de textos de gêneros variados",
    );
    expect(groups[0]!.assuntos[1]!.titulo).toBe(
      "Reconhecimento de tipos e gêneros textuais",
    );
    expect(groups[0]!.assuntos[4]!.titulo).toBe(
      "Emprego de elementos de referenciação, substituição e repetição, de conectores e de outros elementos de sequenciação textual",
    );
    expect(groups[0]!.assuntos[7]!.titulo).toBe(
      "Emprego das classes de palavras",
    );
    expect(groups[0]!.assuntos[19]!.titulo).toBe(
      "Reescrita de textos de diferentes gêneros e níveis de formalidade",
    );

    // Nenhum assunto deve começar com número (ex.: "1 ", "5.1 ")
    for (const assunto of groups[0]!.assuntos) {
      expect(assunto.titulo).not.toMatch(/^\d+(?:\.\d+)*/);
      expect(assunto.descricao).not.toMatch(/^\d+(?:\.\d+)*/);
    }
  });

  it("separa múltiplas matérias em linhas diferentes", () => {
    const input = [
      "LÍNGUA PORTUGUESA: 1 Compreensão de textos. 2 Ortografia oficial.",
      "LÍNGUA INGLESA: 1 Compreensão de textos em língua inglesa e itens gramaticais relevantes para o entendimento dos sentidos dos textos",
    ].join("\n");

    const groups = parseAssuntosFromText(input);
    expect(groups).toHaveLength(2);
    expect(groups[0]!.materiaNome).toBe("LÍNGUA PORTUGUESA");
    expect(groups[0]!.assuntos.map((a) => a.titulo)).toEqual([
      "Compreensão de textos",
      "Ortografia oficial",
    ]);
    expect(groups[1]!.materiaNome).toBe("LÍNGUA INGLESA");
    expect(groups[1]!.assuntos.map((a) => a.titulo)).toEqual([
      "Compreensão de textos em língua inglesa e itens gramaticais relevantes para o entendimento dos sentidos dos textos",
    ]);
  });

  it("aceita lista numerada sem prefixo de matéria e despreza os números", () => {
    const input =
      "1 Atos administrativos. 2 Poderes administrativos. 2.1 Poder de polícia.";
    const groups = parseAssuntosFromText(input);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.materiaNome).toBeNull();
    expect(groups[0]!.assuntos.map((a) => a.titulo)).toEqual([
      "Atos administrativos",
      "Poderes administrativos",
      "Poder de polícia",
    ]);
  });

  it("aceita variações de numeração (1., 2.1), 3 -) e preserva números no meio da frase", () => {
    const input =
      "DIREITO ADMINISTRATIVO:\n1. Lei 8.112 de 1990 e agentes públicos.\n2.1) Poder de polícia.\n2.2 - Improbidade administrativa.";
    const groups = parseAssuntosFromText(input);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.materiaNome).toBe("DIREITO ADMINISTRATIVO");
    expect(groups[0]!.assuntos.map((a) => a.titulo)).toEqual([
      "Lei 8.112 de 1990 e agentes públicos",
      "Poder de polícia",
      "Improbidade administrativa",
    ]);
  });

  it("remove referências finais de edital ((item ...), (itens ...)) de título e descrição", () => {
    const input = [
      "1. Números reais, múltiplos, divisores, MDC e MMC (item 1)",
      "2. Cadastro de pessoas físicas e jurídicas (itens 2.1–2.2.4)",
      "3. Funções de 1º e 2º graus (item 3 parte 1)",
      "4. Juros simples e compostos (itens 6, 6.1 e 6.2)",
    ].join("\n");

    const groups = parseAssuntosFromText(input);
    expect(groups).toHaveLength(1);
    const expected = [
      "Números reais, múltiplos, divisores, MDC e MMC",
      "Cadastro de pessoas físicas e jurídicas",
      "Funções de 1º e 2º graus",
      "Juros simples e compostos",
    ];
    expect(groups[0]!.assuntos.map((a) => a.titulo)).toEqual(expected);
    expect(groups[0]!.assuntos.map((a) => a.descricao)).toEqual(expected);
  });

  it("remove subnumeração solta após vírgula e preserva números de leis e normas", () => {
    const input = [
      "METODOLOGIAS ÁGEIS: 8.1 Scrum, 8.2 Kanban, 8.3 XP.",
      "CONFORMIDADE: 1. LGPD — Lei 13.709/2018 e Res. CMN 4.893/2021 (itens 9.16 e 9.18).",
    ].join("\n");

    const groups = parseAssuntosFromText(input);
    expect(groups).toHaveLength(2);
    expect(groups[0]!.assuntos[0]!.titulo).toBe("Scrum, Kanban, XP");
    expect(groups[0]!.assuntos[0]!.descricao).toBe("Scrum, Kanban, XP");
    expect(groups[1]!.assuntos[0]!.titulo).toBe(
      "LGPD — Lei 13.709/2018 e Res. CMN 4.893/2021",
    );
    expect(groups[1]!.assuntos[0]!.descricao).toBe(
      "LGPD — Lei 13.709/2018 e Res. CMN 4.893/2021",
    );
  });
});
