import { supabase } from "@/lib/supabase";
import type { Assunto } from "@/types/database";

export async function listAssuntosByMateria(
  materiaId: string,
): Promise<Assunto[]> {
  const { data, error } = await supabase
    .from("assuntos")
    .select("*")
    .eq("materia_id", materiaId)
    .order("ordem", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as Assunto[];
}

export async function getAssuntoById(id: string): Promise<Assunto | null> {
  const { data, error } = await supabase
    .from("assuntos")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return (data as Assunto | null) ?? null;
}
