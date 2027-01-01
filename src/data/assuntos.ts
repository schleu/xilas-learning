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

export async function updateAssunto(
  id: string,
  payload: Partial<
    Pick<
      Assunto,
      | "codigo"
      | "titulo"
      | "descricao"
      | "resumo"
      | "conteudo_completo"
      | "referencias"
      | "ordem"
    >
  >,
): Promise<Assunto> {
  const { data, error } = await supabase
    .from("assuntos")
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;
  return data as Assunto;
}

export async function deleteAssunto(id: string): Promise<void> {
  const { error } = await supabase.from("assuntos").delete().eq("id", id);
  if (error) throw error;
}
