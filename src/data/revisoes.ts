import { supabase } from "@/lib/supabase";
import type {
  CadernoErroItem,
  ItemReview,
  ItemTipo,
} from "@/types/database";

function getTodayIsoSaoPaulo(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function getDueReviewCount(userId: string): Promise<number> {
  const today = getTodayIsoSaoPaulo();
  const { count, error } = await supabase
    .from("item_review")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .lte("proxima_em", today);
  if (error) throw error;
  return count ?? 0;
}

export async function listDueReviews(userId: string): Promise<ItemReview[]> {
  const today = getTodayIsoSaoPaulo();
  const { data, error } = await supabase
    .from("item_review")
    .select("*")
    .eq("user_id", userId)
    .lte("proxima_em", today)
    .order("proxima_em", { ascending: true })
    .order("caixa", { ascending: true });
  if (error) throw error;
  return (data ?? []) as ItemReview[];
}

export interface CadernoErrosFilter {
  materiaId?: string;
  assuntoId?: string;
  itemTipo?: ItemTipo;
  periodDays?: number;
}

export async function listCadernoErros(
  userId: string,
  filter: CadernoErrosFilter = {},
): Promise<CadernoErroItem[]> {
  let query = supabase
    .from("v_caderno_erros")
    .select("*")
    .eq("user_id", userId)
    .order("ultima_resposta_em", { ascending: false });

  if (filter.materiaId) query = query.eq("materia_id", filter.materiaId);
  if (filter.assuntoId) query = query.eq("assunto_id", filter.assuntoId);
  if (filter.itemTipo) query = query.eq("item_tipo", filter.itemTipo);
  if (filter.periodDays && filter.periodDays > 0) {
    const since = new Date(
      Date.now() - filter.periodDays * 24 * 60 * 60 * 1000,
    ).toISOString();
    query = query.gte("ultima_resposta_em", since);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as CadernoErroItem[];
}

export async function archiveCadernoErro(
  userId: string,
  itemRefId: string,
): Promise<void> {
  const { error } = await supabase
    .from("item_review")
    .update({ arquivado_erro: true })
    .eq("user_id", userId)
    .eq("item_ref_id", itemRefId);
  if (error) throw error;
}
