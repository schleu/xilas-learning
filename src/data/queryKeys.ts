import type { AtividadeNivel, AtividadeTipo, QuestaoTipo } from "@/types/database";

export const queryKeys = {
  profile: (userId?: string) => ["profile", userId] as const,
  llmProviders: ["llm-providers-catalog"] as const,
  concursos: {
    all: ["concursos"] as const,
    options: ["concursos", "options"] as const,
    detail: (idOrSlug: string) => ["concursos", "detail", idOrSlug] as const,
    conteudos: (concursoId: string) =>
      ["concursos", "conteudos", concursoId] as const,
    provas: (concursoId: string) =>
      ["concursos", "provas", concursoId] as const,
  },
  userConcursos: (userId?: string) => ["user-concursos", userId] as const,
  userConteudoProgress: (userId?: string, concursoId?: string) =>
    ["user-conteudo-progress", userId, concursoId] as const,
  materias: {
    all: ["materias"] as const,
    count: ["materias", "count"] as const,
    byConcurso: (concursoId: string) =>
      ["materias", "concurso", concursoId] as const,
    detail: (idOrSlug: string) => ["materias", "detail", idOrSlug] as const,
  },
  estudo: {
    counts: ["estudo", "counts"] as const,
  },
  assuntos: {
    byMateria: (materiaId: string) => ["assuntos", materiaId] as const,
    byIds: (idsKey: string) => ["assuntos", "by-ids", idsKey] as const,
    catalogIndex: ["assuntos", "catalog-index"] as const,
    detail: (assuntoId: string) => ["assuntos", "detail", assuntoId] as const,
  },
  flashcards: {
    byMateria: (materiaId: string, nivel?: AtividadeNivel) =>
      ["flashcards", materiaId, nivel ?? "all"] as const,
    byMaterias: (idsKey: string) => ["flashcards", "batch", idsKey] as const,
  },
  flipcards: {
    byMateria: (materiaId: string, nivel?: AtividadeNivel) =>
      ["flipcards", materiaId, nivel ?? "all"] as const,
    byMaterias: (idsKey: string) => ["flipcards", "batch", idsKey] as const,
  },
  questoes: {
    byMateria: (
      materiaId: string,
      tipo?: QuestaoTipo,
      nivel?: AtividadeNivel,
    ) => ["questoes", materiaId, tipo ?? "all", nivel ?? "all"] as const,
    byMaterias: (idsKey: string) => ["questoes", "batch", idsKey] as const,
  },
  itens: {
    counts: (tipo: AtividadeTipo) => ["itens", "counts", tipo] as const,
    availability: (tipo: AtividadeTipo) =>
      ["itens", "availability", tipo] as const,
    availabilityDetailed: (tipo: AtividadeTipo) =>
      ["itens", "availability-detailed", tipo] as const,
  },
  sessions: {
    all: ["sessions"] as const,
    history: (filters?: Record<string, unknown>) =>
      ["sessions", "history", filters ?? {}] as const,
    lastEquivalent: (tipo: AtividadeTipo, materiaId: string) =>
      ["sessions", "last-equivalent", tipo, materiaId] as const,
  },
  ranking: {
    globalRoot: ["ranking", "global"] as const,
    global: (period: string) => ["ranking", "global", period] as const,
    personal: () => ["ranking", "personal"] as const,
  },
  progresso: {
    all: (userId?: string) => ["progresso", userId] as const,
    byAssuntos: (userId?: string, idsKey?: string) =>
      ["progresso", userId, idsKey ?? ""] as const,
    summaryByMateria: (userId?: string) =>
      ["progresso", userId, "summary-by-materia"] as const,
  },
  revisoes: {
    root: (userId?: string) => ["revisoes", userId] as const,
    dueCount: (userId?: string) => ["revisoes", userId, "due-count"] as const,
    dueByMateria: (userId?: string) =>
      ["revisoes", userId, "due-by-materia"] as const,
  },
  cadernoErros: {
    root: (userId?: string) => ["caderno-erros", userId] as const,
    list: (userId?: string, filters?: Record<string, unknown>) =>
      ["caderno-erros", userId, filters ?? {}] as const,
  },
  plano: {
    byConcurso: (userId?: string, concursoId?: string) =>
      ["plano", userId, concursoId ?? ""] as const,
  },
  dashboard: {
    today: (userId?: string) => ["dashboard", "today", userId] as const,
  },
} as const;
