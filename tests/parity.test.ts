import { describe, expect, it } from "vitest";
import { normalizeNickname as normalizeFront } from "@/features/auth/nickname";
import { formatStudyContextPreview } from "@/lib/studyContext";
import { formatStudyContextForPrompt } from "../supabase/functions/_shared/studyContext";
import { normalizeNickname as normalizeBack } from "../supabase/functions/nickname-auth/useCases";

describe("paridade front ↔ back", () => {
  it("mantém normalização de nickname idêntica entre front e edge function", () => {
    const samples = ["@Danilo_Dev", "  JOAO.SILVA ", "maria-123", "@@test"];
    for (const sample of samples) {
      expect(normalizeFront(sample)).toBe(normalizeBack(sample));
    }
  });

  it("gera blocos compatíveis de contexto de estudo entre preview e prompt", () => {
    const assunto = {
      titulo: "Princípios Fundamentais",
      descricao: "Arts. 1º a 4º",
      resumo: "Resumo objetivo.",
      conteudo_completo: "Texto base completo da aula.",
    };
    const front = formatStudyContextPreview(assunto, 2000);
    const back = formatStudyContextForPrompt(assunto, 2000);

    expect(front).toContain("Resumo objetivo.");
    expect(back).toContain("Resumo objetivo.");
    expect(front).toContain("Texto base completo da aula.");
    expect(back).toContain("Texto base completo da aula.");
  });
});
