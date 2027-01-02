import { supabase } from "@/lib/supabase";
import type { Assunto } from "@/types/database";

export type AssuntoIndexRow = Pick<
  Assunto,
  "id" | "materia_id" | "codigo" | "titulo" | "descricao" | "ordem" | "created_at"
>;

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

export async function listAssuntosByIds(ids: string[]): Promise<Assunto[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("assuntos")
    .select("*")
    .in("id", ids)
    .order("ordem", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Assunto[];
}

export async function listAssuntosCatalogIndex(): Promise<AssuntoIndexRow[]> {
  const { data, error } = await supabase
    .from("assuntos")
    .select("id, materia_id, codigo, titulo, descricao, ordem, created_at")
    .order("ordem", { ascending: true });
  if (error) throw error;
  return (data ?? []) as AssuntoIndexRow[];
}

export async function countAssuntosByMateria(): Promise<Map<string, number>> {
  const { data, error } = await supabase.from("assuntos").select("materia_id");
  if (error) throw error;
  const counts = new Map<string, number>();
  for (const row of data ?? []) {
    const mid = row.materia_id as string;
    counts.set(mid, (counts.get(mid) ?? 0) + 1);
  }
  return counts;
}
