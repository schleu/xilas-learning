import { describe, expect, it } from "vitest";
import {
  detectExamSections,
  matchMateriaByName,
} from "../src/features/estudo/pdfSectionHeuristic";

describe("pdfSectionHeuristic", () => {
  const userMaterias = [
    { id: "m-port", nome: "Língua Portuguesa" },
    { id: "m-eng", nome: "Engenharia de Software" },
    { id: "m-bd", nome: "Banco de Dados" },
  ];

  it("identifica cabeçalhos de disciplina típicos de provas brasileiras e associa à matéria do usuário", () => {
    const samplePdf = [
      "LÍNGUA PORTUGUESA",
      "Questão 1. Leia o texto a seguir e assinale a alternativa correta.",
      "A) Opção A",
      "ENGENHARIA DE SOFTWARE",
      "Questão 15. Sobre o modelo ágil Scrum, assinale a correta.",
      "BANCO DE DADOS",
      "Questão 30. Em SQL, a cláusula GROUP BY serve para...",
    ].join("\n");

    const sections = detectExamSections(samplePdf, userMaterias);
    expect(sections).toHaveLength(3);
    expect(sections[0]!.matchedMateriaId).toBe("m-port");
    expect(sections[1]!.matchedMateriaId).toBe("m-eng");
    expect(sections[2]!.matchedMateriaId).toBe("m-bd");
  });

  it("retorna matchedMateriaId null quando a seção não está cadastrada (acionando fallback IA)", () => {
    const samplePdf = [
      "CONHECIMENTOS ESPECÍFICOS",
      "Questão 41. Em relação à arquitetura de microsserviços...",
    ].join("\n");

    const sections = detectExamSections(samplePdf, userMaterias);
    expect(sections).toHaveLength(1);
    expect(sections[0]!.header).toBe("CONHECIMENTOS ESPECÍFICOS");
    expect(sections[0]!.matchedMateriaId).toBeNull();
  });

  it("faz casamento accent-insensitive de nomes de matérias", () => {
    const match = matchMateriaByName("LINGUA PORTUGUESA", userMaterias);
    expect(match?.id).toBe("m-port");
  });
});
