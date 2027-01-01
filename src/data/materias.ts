import { supabase } from "@/lib/supabase";
import type { Materia } from "@/types/database";

export async function listMaterias(concursoId?: string): Promise<Materia[]> {
  let query = supabase
    .from("materias")
    .select("*")
    .order("nome", { ascending: true });

  if (concursoId) {
    query = query.eq("concurso_id", concursoId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Materia[];
}

export async function getMateriaById(id: string): Promise<Materia | null> {
  const { data, error } = await supabase
    .from("materias")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return (data as Materia | null) ?? null;
}
