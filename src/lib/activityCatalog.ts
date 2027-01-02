import type { AtividadeNivel, AtividadeTipo } from "@/types/database";

export const ALL_ATIVIDADE_NIVEIS: readonly AtividadeNivel[] = [
  "iniciante",
  "intermediario",
  "avancado",
  "especialista",
];

export type AssuntoAtividadeTipo = Exclude<AtividadeTipo, "simulado">;

export interface ActivityCatalogEntry {
  tipo: AtividadeTipo;
  slug: string;
  label: string;
  shortLabel: string;
  description: string;
  badge: string;
  supportsAssuntoFilter: boolean;
  optionalFocusMode: boolean;
}

export const ACTIVITY_CATALOG: readonly ActivityCatalogEntry[] = [
  {
    tipo: "flashcard",
    slug: "flashcards",
    label: "Flashcards",
    shortLabel: "Flashcard",
    description:
      "Revisão rápida com assunto e tópicos curtos em poucas palavras.",
    badge: "Memória rápida",
    supportsAssuntoFilter: true,
    optionalFocusMode: true,
  },
  {
    tipo: "flipcard",
    slug: "flipcards",
    label: "Flipcards",
    shortLabel: "Flipcard",
    description:
      "Pergunta e resposta com giro 3D e aba de configuração de giro automático.",
    badge: "Frente / Verso",
    supportsAssuntoFilter: true,
    optionalFocusMode: true,
  },
  {
    tipo: "quiz",
    slug: "quiz",
    label: "Quiz",
    shortLabel: "Quiz",
    description:
      "1 pergunta por vez (múltipla escolha ou C/E), com pontuação com ou sem tempo.",
    badge: "Objetiva",
    supportsAssuntoFilter: true,
    optionalFocusMode: false,
  },
  {
    tipo: "quiz_escrito",
    slug: "quiz-escrito",
    label: "Quiz Escrito",
    shortLabel: "Quiz Escrito",
    description:
      "Resposta aberta corrigida automaticamente por IA com feedback detalhado.",
    badge: "IA Discursiva",
    supportsAssuntoFilter: true,
    optionalFocusMode: false,
  },
  {
    tipo: "simulado",
    slug: "simulado",
    label: "Simulado",
    shortLabel: "Simulado",
    description:
      "Prova cronometrada com múltiplas matérias, pontuação fixa e proteção anti-saída.",
    badge: "Modo Foco",
    supportsAssuntoFilter: false,
    optionalFocusMode: false,
  },
];

export const ACTIVITY_CATALOG_BY_TYPE: Record<
  AtividadeTipo,
  ActivityCatalogEntry
> = ACTIVITY_CATALOG.reduce(
  (acc, entry) => {
    acc[entry.tipo] = entry;
    return acc;
  },
  {} as Record<AtividadeTipo, ActivityCatalogEntry>,
);

export const ASSUNTO_ACTIVITY_ENTRIES: readonly ActivityCatalogEntry[] =
  ACTIVITY_CATALOG.filter((entry) => entry.supportsAssuntoFilter);

export function parseNivelParam(
  raw: string | null | undefined,
  fallback: AtividadeNivel = "iniciante",
): AtividadeNivel {
  if (!raw) return fallback;
  const normalized = raw.trim().toLowerCase();
  return ALL_ATIVIDADE_NIVEIS.includes(normalized as AtividadeNivel)
    ? (normalized as AtividadeNivel)
    : fallback;
}

export function parseNiveisParam(
  raw: string | null | undefined,
  fallback: AtividadeNivel = "iniciante",
): AtividadeNivel[] {
  if (!raw) return [fallback];
  const parsed = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is AtividadeNivel =>
      ALL_ATIVIDADE_NIVEIS.includes(s as AtividadeNivel),
    );
  return parsed.length > 0 ? Array.from(new Set(parsed)) : [fallback];
}
