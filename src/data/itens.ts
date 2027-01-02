import { OBJECTIVE_QUESTAO_TIPOS } from "@/features/atividades/shared/questaoOptions";
import { supabase } from "@/lib/supabase";
import type {
  AtividadeNivel,
  AtividadeTipo,
  Flashcard,
  Flipcard,
  Questao,
  QuestaoTipo,
} from "@/types/database";

export interface ItemFilter {
  materiaId?: string;
  materiaIds?: string[];
  niveis?: AtividadeNivel[];
  assuntoIds?: string[];
  ids?: string[];
}

export interface AvailabilityRow {
  id: string;
  materia_id: string;
  assunto_id: string | null;
  nivel: AtividadeNivel;
}

const AVAILABILITY_LOADERS: Record<
  AtividadeTipo,
  () => Promise<AvailabilityRow[]>
> = {
  flashcard: async () => {
    const { data, error } = await supabase
      .from("flashcards")
      .select("id, materia_id, assunto_id, nivel");
    if (error) throw error;
    return (data ?? []) as AvailabilityRow[];
  },
  flipcard: async () => {
    const { data, error } = await supabase
      .from("flipcards")
      .select("id, materia_id, assunto_id, nivel");
    if (error) throw error;
    return (data ?? []) as AvailabilityRow[];
  },
  quiz_escrito: async () => {
    const { data, error } = await supabase
      .from("questoes")
      .select("id, materia_id, assunto_id, nivel")
      .eq("tipo", "escrita");
    if (error) throw error;
    return (data ?? []) as AvailabilityRow[];
  },
  quiz: async () => {
    const { data, error } = await supabase
      .from("questoes")
      .select("id, materia_id, assunto_id, nivel")
      .in("tipo", OBJECTIVE_QUESTAO_TIPOS);
    if (error) throw error;
    return (data ?? []) as AvailabilityRow[];
  },
  simulado: async () => {
    const { data, error } = await supabase
      .from("questoes")
      .select("id, materia_id, assunto_id, nivel")
      .in("tipo", OBJECTIVE_QUESTAO_TIPOS);
    if (error) throw error;
    return (data ?? []) as AvailabilityRow[];
  },
};

export async function listActivityAvailability(
  tipo: AtividadeTipo,
): Promise<AvailabilityRow[]> {
  return AVAILABILITY_LOADERS[tipo]();
}

export async function listFlashcards(filter: ItemFilter): Promise<Flashcard[]> {
  let query = supabase
    .from("flashcards")
    .select("*")
    .order("created_at", { ascending: true });

  if (filter.materiaId) query = query.eq("materia_id", filter.materiaId);
  if (filter.materiaIds?.length) query = query.in("materia_id", filter.materiaIds);
  if (filter.niveis?.length) query = query.in("nivel", filter.niveis);
  if (filter.assuntoIds?.length) query = query.in("assunto_id", filter.assuntoIds);
  if (filter.ids?.length) query = query.in("id", filter.ids);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Flashcard[];
}

export async function listFlipcards(filter: ItemFilter): Promise<Flipcard[]> {
  let query = supabase
    .from("flipcards")
    .select("*")
    .order("created_at", { ascending: true });

  if (filter.materiaId) query = query.eq("materia_id", filter.materiaId);
  if (filter.materiaIds?.length) query = query.in("materia_id", filter.materiaIds);
  if (filter.niveis?.length) query = query.in("nivel", filter.niveis);
  if (filter.assuntoIds?.length) query = query.in("assunto_id", filter.assuntoIds);
  if (filter.ids?.length) query = query.in("id", filter.ids);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Flipcard[];
}

export async function listQuestoes(
  filter: ItemFilter & { tipo?: QuestaoTipo; tipos?: QuestaoTipo[] },
): Promise<Questao[]> {
  let query = supabase
    .from("questoes")
    .select("*")
    .order("created_at", { ascending: true });

  if (filter.materiaId) query = query.eq("materia_id", filter.materiaId);
  if (filter.materiaIds?.length) query = query.in("materia_id", filter.materiaIds);
  if (filter.tipo) query = query.eq("tipo", filter.tipo);
  if (filter.tipos?.length) query = query.in("tipo", filter.tipos);
  if (filter.niveis?.length) query = query.in("nivel", filter.niveis);
  if (filter.assuntoIds?.length) query = query.in("assunto_id", filter.assuntoIds);
  if (filter.ids?.length) query = query.in("id", filter.ids);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Questao[];
}

export async function listActivityItemsByMaterias(materiaIds: string[]) {
  if (materiaIds.length === 0) {
    return {
      flashcards: [] as Pick<
        Flashcard,
        "id" | "materia_id" | "assunto_id" | "nivel" | "topicos"
      >[],
      flipcards: [] as Pick<
        Flipcard,
        "id" | "materia_id" | "assunto_id" | "nivel" | "pergunta"
      >[],
      questoes: [] as Pick<
        Questao,
        "id" | "materia_id" | "assunto_id" | "tipo" | "nivel" | "enunciado"
      >[],
    };
  }

  const [fcRes, flRes, qRes] = await Promise.all([
    supabase
      .from("flashcards")
      .select("id, materia_id, assunto_id, nivel, topicos")
      .in("materia_id", materiaIds),
    supabase
      .from("flipcards")
      .select("id, materia_id, assunto_id, nivel, pergunta")
      .in("materia_id", materiaIds),
    supabase
      .from("questoes")
      .select("id, materia_id, assunto_id, tipo, nivel, enunciado")
      .in("materia_id", materiaIds),
  ]);

  if (fcRes.error) throw fcRes.error;
  if (flRes.error) throw flRes.error;
  if (qRes.error) throw qRes.error;

  return {
    flashcards: (fcRes.data ?? []) as Pick<
      Flashcard,
      "id" | "materia_id" | "assunto_id" | "nivel" | "topicos"
    >[],
    flipcards: (flRes.data ?? []) as Pick<
      Flipcard,
      "id" | "materia_id" | "assunto_id" | "nivel" | "pergunta"
    >[],
    questoes: (qRes.data ?? []) as Pick<
      Questao,
      "id" | "materia_id" | "assunto_id" | "tipo" | "nivel" | "enunciado"
    >[],
  };
}

export async function listEstudoCounts(): Promise<{
  assuntosByMateria: Record<string, number>;
  atividadesByMateria: Record<string, number>;
}> {
  const [assRes, fcRes, flRes, qRes] = await Promise.all([
    supabase.from("assuntos").select("materia_id"),
    supabase.from("flashcards").select("materia_id"),
    supabase.from("flipcards").select("materia_id"),
    supabase.from("questoes").select("materia_id"),
  ]);

  const assuntosByMateria: Record<string, number> = {};
  const atividadesByMateria: Record<string, number> = {};

  for (const row of assRes.data ?? []) {
    const mid = row.materia_id as string;
    assuntosByMateria[mid] = (assuntosByMateria[mid] ?? 0) + 1;
  }

  for (const list of [fcRes.data, flRes.data, qRes.data]) {
    for (const row of list ?? []) {
      const mid = row.materia_id as string;
      atividadesByMateria[mid] = (atividadesByMateria[mid] ?? 0) + 1;
    }
  }

  return { assuntosByMateria, atividadesByMateria };
}

export async function listItemReviewStats(
  userId: string,
  materiaId?: string,
): Promise<Map<string, { caixa: number; total_erros: number }>> {
  let query = supabase
    .from("item_review")
    .select("item_ref_id, caixa, total_erros")
    .eq("user_id", userId);
  if (materiaId) query = query.eq("materia_id", materiaId);

  const { data, error } = await query;
  if (error) throw error;

  const map = new Map<string, { caixa: number; total_erros: number }>();
  for (const row of data ?? []) {
    map.set(row.item_ref_id as string, {
      caixa: Number(row.caixa ?? 1),
      total_erros: Number(row.total_erros ?? 0),
    });
  }
  return map;
}
