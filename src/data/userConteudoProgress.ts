import { supabase } from "@/lib/supabase";
import type { UserConteudoProgress } from "@/types/database";

export async function listUserConteudoProgress(
  userId: string,
  conteudoIds: string[],
): Promise<UserConteudoProgress[]> {
  if (conteudoIds.length === 0) return [];

  const { data, error } = await supabase
    .from("user_conteudo_progress")
    .select("*")
    .eq("user_id", userId)
    .in("conteudo_id", conteudoIds);

  if (error) throw error;
  return (data ?? []) as UserConteudoProgress[];
}

export async function upsertUserConteudoConcluido(
  userId: string,
  conteudoId: string,
  concluido: boolean,
): Promise<void> {
  const { error } = await supabase.from("user_conteudo_progress").upsert(
    {
      user_id: userId,
      conteudo_id: conteudoId,
      concluido,
    },
    { onConflict: "user_id,conteudo_id" },
  );

  if (error) throw error;
}
