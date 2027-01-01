import { describe, expect, it } from "vitest";
import {
  formatStudyContextPreview,
  hasAssuntoStudyContent,
} from "@/lib/studyContext";

describe("hasAssuntoStudyContent", () => {
  it("returns false for empty or missing content", () => {
    expect(hasAssuntoStudyContent(null)).toBe(false);
    expect(hasAssuntoStudyContent(undefined)).toBe(false);
    expect(
      hasAssuntoStudyContent({ resumo: "", conteudo_completo: "   " }),
    ).toBe(false);
  });

  it("returns true when resumo or conteudo_completo is filled", () => {
    expect(
      hasAssuntoStudyContent({ resumo: "Resumo curto", conteudo_completo: "" }),
    ).toBe(true);
    expect(
      hasAssuntoStudyContent({
        resumo: "",
        conteudo_completo: "Conteúdo detalhado",
      }),
    ).toBe(true);
  });
});

describe("formatStudyContextPreview", () => {
  it("returns empty string when all fields are empty", () => {
    expect(
      formatStudyContextPreview({
        resumo: "  ",
        conteudo_completo: "",
        referencias: [],
      }),
    ).toBe("");
  });

  it("formats resumo, conteudo_completo, and up to 6 referencias", () => {
    const out = formatStudyContextPreview({
      resumo: "Resumo do SFN",
      conteudo_completo: "Aula completa sobre CMN e BACEN.",
      referencias: [
        {
          titulo: "LC nº 179/2021",
          tipo: "lei",
          autor_ou_orgao: "Presidência da República",
        },
        { titulo: "Ref 2", tipo: "livro" },
        { titulo: "Ref 3", tipo: "artigo" },
        { titulo: "Ref 4", tipo: "site" },
        { titulo: "Ref 5", tipo: "edital" },
        { titulo: "Ref 6", tipo: "outro" },
        { titulo: "Ref 7 (deve ser omitida)", tipo: "outro" },
      ],
    });

    expect(out).toContain("MATERIAL DE ESTUDO DO ASSUNTO");
    expect(out).toContain("Resumo:\nResumo do SFN");
    expect(out).toContain(
      "Conteúdo completo:\nAula completa sobre CMN e BACEN.",
    );
    expect(out).toContain("- [lei] LC nº 179/2021 (Presidência da República)");
    expect(out).toContain("- [outro] Ref 6");
    expect(out).not.toContain("Ref 7");
  });

  it("truncates long content cleanly while preserving marker", () => {
    const longResumo = "R".repeat(1200);
    const longConteudo = "C".repeat(3000);
    const out = formatStudyContextPreview(
      { resumo: longResumo, conteudo_completo: longConteudo },
      600,
    );

    expect(out).toContain("[... conteúdo truncado ...]");
    expect(out.length).toBeLessThan(800);
  });
});
