import { supabase } from "@/lib/supabase";
import type {
  AtividadeNivel,
  Flashcard,
  Flipcard,
  Questao,
  QuestaoTipo,
} from "@/types/database";

export interface ItemFilter {
  materiaId: string;
  niveis?: AtividadeNivel[];
  assuntoIds?: string[];
}

export async function listFlashcards(filter: ItemFilter): Promise<Flashcard[]> {
  let query = supabase
    .from("flashcards")
    .select("*")
    .eq("materia_id", filter.materiaId)
    .order("created_at", { ascending: true });

  if (filter.niveis?.length) {
    query = query.in("nivel", filter.niveis);
  }
  if (filter.assuntoIds?.length) {
    query = query.in("assunto_id", filter.assuntoIds);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Flashcard[];
}

export async function listFlipcards(filter: ItemFilter): Promise<Flipcard[]> {
  let query = supabase
    .from("flipcards")
    .select("*")
    .eq("materia_id", filter.materiaId)
    .order("created_at", { ascending: true });

  if (filter.niveis?.length) {
    query = query.in("nivel", filter.niveis);
  }
  if (filter.assuntoIds?.length) {
    query = query.in("assunto_id", filter.assuntoIds);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Flipcard[];
}

export async function listQuestoes(
  filter: ItemFilter & { tipo?: QuestaoTipo },
): Promise<Questao[]> {
  let query = supabase
    .from("questoes")
    .select("*")
    .eq("materia_id", filter.materiaId)
    .order("created_at", { ascending: true });

  if (filter.tipo) {
    query = query.eq("tipo", filter.tipo);
  }
  if (filter.niveis?.length) {
    query = query.in("nivel", filter.niveis);
  }
  if (filter.assuntoIds?.length) {
    query = query.in("assunto_id", filter.assuntoIds);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Questao[];
}

export async function deleteItem(
  table: "flashcards" | "flipcards" | "questoes",
  id: string,
): Promise<void> {
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) throw error;
}
