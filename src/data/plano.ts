import { supabase } from "@/lib/supabase";
import type { PlanoEstudo, PlanoItem, PlanoItemTipo } from "@/types/database";

export interface PlanoWithItems {
  plano: PlanoEstudo | null;
  items: PlanoItem[];
}

export async function getPlanoByConcurso(
  userId: string,
  concursoId: string,
): Promise<PlanoWithItems> {
  const { data: plano, error: planoErr } = await supabase
    .from("plano_estudo")
    .select("*")
    .eq("user_id", userId)
    .eq("concurso_id", concursoId)
    .maybeSingle();
  if (planoErr) throw planoErr;

  if (!plano) return { plano: null, items: [] };

  const { data: items, error: itemsErr } = await supabase
    .from("plano_item")
    .select("*")
    .eq("plano_id", plano.id)
    .order("data", { ascending: true })
    .order("ordem", { ascending: true });
  if (itemsErr) throw itemsErr;

  return {
    plano: plano as PlanoEstudo,
    items: (items ?? []) as PlanoItem[],
  };
}

export interface SavePlanoInput {
  userId: string;
  concursoId: string;
  diasSemana: number[];
  minutosPorDia: number;
  assuntosPorDia: number;
  reservaRevisaoDias: number;
  inicio: string;
  items: Array<{
    data: string;
    assunto_id: string | null;
    tipo: PlanoItemTipo;
    ordem: number;
  }>;
  preserveCompleted?: boolean;
}

export async function savePlanoWithItems(
  input: SavePlanoInput,
): Promise<PlanoWithItems> {
  const { data: plano, error: planoErr } = await supabase
    .from("plano_estudo")
    .upsert(
      {
        user_id: input.userId,
        concurso_id: input.concursoId,
        dias_semana: input.diasSemana,
        minutos_por_dia: input.minutosPorDia,
        assuntos_por_dia: input.assuntosPorDia,
        reserva_revisao_dias: input.reservaRevisaoDias,
        inicio: input.inicio,
        ativo: true,
      },
      { onConflict: "user_id,concurso_id" },
    )
    .select("*")
    .single();
  if (planoErr || !plano) throw planoErr ?? new Error("Erro ao salvar plano.");

  if (input.preserveCompleted) {
    const { error: delErr } = await supabase
      .from("plano_item")
      .delete()
      .eq("plano_id", plano.id)
      .is("concluido_em", null);
    if (delErr) throw delErr;
  } else {
    const { error: delErr } = await supabase
      .from("plano_item")
      .delete()
      .eq("plano_id", plano.id);
    if (delErr) throw delErr;
  }

  if (input.items.length > 0) {
    const rows = input.items.map((item) => ({
      plano_id: plano.id,
      user_id: input.userId,
      data: item.data,
      assunto_id: item.assunto_id,
      tipo: item.tipo,
      ordem: item.ordem,
    }));
    const { error: insErr } = await supabase.from("plano_item").insert(rows);
    if (insErr) throw insErr;
  }

  return getPlanoByConcurso(input.userId, input.concursoId);
}

export async function togglePlanoItemConcluido(
  itemId: string,
  concluido: boolean,
): Promise<string | null> {
  const value = concluido ? new Date().toISOString() : null;
  const { error } = await supabase
    .from("plano_item")
    .update({ concluido_em: value })
    .eq("id", itemId);
  if (error) throw error;
  return value;
}
