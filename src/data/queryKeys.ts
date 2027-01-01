import type { AtividadeNivel, AtividadeTipo, QuestaoTipo } from "@/types/database";

export const queryKeys = {
  profile: (userId?: string) => ["profile", userId] as const,
  concursos: {
    all: ["concursos"] as const,
    detail: (idOrSlug: string) => ["concursos", "detail", idOrSlug] as const,
  },
  userConcursos: (userId?: string) => ["user-concursos", userId] as const,
  userConteudoProgress: (userId?: string, concursoId?: string) =>
    ["user-conteudo-progress", userId, concursoId] as const,
  materias: {
    all: ["materias"] as const,
    byConcurso: (concursoId: string) =>
      ["materias", "concurso", concursoId] as const,
    detail: (idOrSlug: string) => ["materias", "detail", idOrSlug] as const,
  },
  assuntos: {
    byMateria: (materiaId: string) => ["assuntos", materiaId] as const,
    detail: (assuntoId: string) => ["assuntos", "detail", assuntoId] as const,
  },
  flashcards: {
    byMateria: (materiaId: string, nivel?: AtividadeNivel) =>
      ["flashcards", materiaId, nivel ?? "all"] as const,
  },
  flipcards: {
    byMateria: (materiaId: string, nivel?: AtividadeNivel) =>
      ["flipcards", materiaId, nivel ?? "all"] as const,
  },
  questoes: {
    byMateria: (
      materiaId: string,
      tipo?: QuestaoTipo,
      nivel?: AtividadeNivel,
    ) => ["questoes", materiaId, tipo ?? "all", nivel ?? "all"] as const,
  },
  itens: {
    counts: (tipo: AtividadeTipo) => ["itens", "counts", tipo] as const,
  },
  sessions: {
    all: ["sessions"] as const,
    history: (filters?: Record<string, unknown>) =>
      ["sessions", "history", filters ?? {}] as const,
  },
  ranking: {
    global: (period: string) => ["ranking", "global", period] as const,
    personal: () => ["ranking", "personal"] as const,
  },
} as const;
