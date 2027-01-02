import type { Questao, QuestaoTipo, QuizOpcao } from "@/types/database";

export const OBJECTIVE_QUESTAO_TIPOS: QuestaoTipo[] = [
  "multipla_escolha",
  "certo_errado",
];

const MULTIPLA_ESCOLHA_KEYS: QuizOpcao[] = ["a", "b", "c", "d", "e"];

export interface RenderedQuestaoOption {
  key: QuizOpcao;
  label: string;
  text: string;
}

export function isObjectiveQuestaoTipo(tipo: QuestaoTipo): boolean {
  return tipo === "multipla_escolha" || tipo === "certo_errado";
}

export function getQuestaoOptions(
  questao: Pick<Questao, "tipo" | "alternativas">,
): RenderedQuestaoOption[] {
  if (questao.tipo === "certo_errado") {
    return [
      {
        key: "c",
        label: "C",
        text: questao.alternativas?.c?.trim() || "Certo",
      },
      {
        key: "e",
        label: "E",
        text: questao.alternativas?.e?.trim() || "Errado",
      },
    ];
  }

  if (questao.tipo === "multipla_escolha") {
    const options: RenderedQuestaoOption[] = [];
    for (const key of MULTIPLA_ESCOLHA_KEYS) {
      const text = questao.alternativas?.[key]?.trim() ?? "";
      if (!text) continue;
      options.push({
        key,
        label: key.toUpperCase(),
        text,
      });
    }
    return options;
  }

  return [];
}

export function formatQuestaoOpcao(
  questao: Pick<Questao, "tipo">,
  opcao: QuizOpcao | null | undefined,
): string {
  if (!opcao) return "";
  if (questao.tipo === "certo_errado") {
    if (opcao === "c") return "Certo";
    if (opcao === "e") return "Errado";
  }
  return opcao.toUpperCase();
}
