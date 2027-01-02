import { supabase } from "@/lib/supabase";
import type { Concurso, ConteudoProgramatico, Prova } from "@/types/database";

export interface ConcursoOption {
  id: string;
  titulo: string;
}

export async function listConcursos(): Promise<Concurso[]> {
  const { data, error } = await supabase
    .from("concursos")
    .select("*")
    .order("data_prova", { ascending: true, nullsFirst: false });
  if (error) throw error;
  return (data ?? []) as Concurso[];
}

export async function listConcursoOptions(): Promise<ConcursoOption[]> {
  const { data, error } = await supabase
    .from("concursos")
    .select("id, titulo")
    .order("titulo", { ascending: true });
  if (error) throw error;
  return (data ?? []) as ConcursoOption[];
}

export async function getConcursoById(id: string): Promise<Concurso | null> {
  const { data, error } = await supabase
    .from("concursos")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data ?? null) as Concurso | null;
}

export async function listConteudosByConcurso(
  concursoId: string,
): Promise<ConteudoProgramatico[]> {
  const { data, error } = await supabase
    .from("conteudos_programaticos")
    .select("*")
    .eq("concurso_id", concursoId)
    .order("ordem", { ascending: true });
  if (error) throw error;
  return (data ?? []) as ConteudoProgramatico[];
}

export async function listProvasByConcurso(
  concursoId: string,
): Promise<Prova[]> {
  const { data, error } = await supabase
    .from("provas")
    .select("*")
    .eq("concurso_id", concursoId)
    .order("ano", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Prova[];
}
