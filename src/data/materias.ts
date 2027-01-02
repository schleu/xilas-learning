import { supabase } from "@/lib/supabase";
import type { Materia } from "@/types/database";

export async function listMaterias(): Promise<Materia[]> {
  const { data, error } = await supabase
    .from("materias")
    .select("*")
    .order("nome", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Materia[];
}

export async function listMateriasByConcurso(
  concursoId: string,
): Promise<Materia[]> {
  const { data, error } = await supabase
    .from("materias")
    .select("*")
    .eq("concurso_id", concursoId)
    .order("nome", { ascending: true });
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
  return (data ?? null) as Materia | null;
}

export async function countMaterias(): Promise<number> {
  const { count, error } = await supabase
    .from("materias")
    .select("*", { count: "exact", head: true });
  if (error) throw error;
  return count ?? 0;
}
